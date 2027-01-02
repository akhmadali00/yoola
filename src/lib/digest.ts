import { getBalances, getDayTransactions, getDebts, getPeriodStats, getSetting, getSubscriptions, type DayTx } from "./finance";
import type { Item, CheckinData, EveningData, MorningData } from "./messages";
import { remindersFor, whenText } from "./subscriptions";
import { getPlan, getWorkouts } from "./sport";
import { cellFor, dowOf, weekStartOf, weekStat } from "./sportrules";
import { getTasks, type Task } from "./tasks";
import { addDaysYmd, isDoneOn, localYmd, occursOn } from "./taskrules";
import { hhmm } from "./tz";
import { getPosts, getShoots } from "./work";

const byTime = (a: Item, b: Item) => (a.time ?? "99").localeCompare(b.time ?? "99");
const toItem = (t: Task, now: Date, date?: string): Item => ({ title: t.title, time: t.due_time, place: t.place, kind: t.kind, date, isNew: now.getTime() - Date.parse(t.created_at) < 86400000 });

function debtsDue(debts: Awaited<ReturnType<typeof getDebts>>, today: string, days = 3) {
  const soon = addDaysYmd(today, days);
  return debts.filter((d) => d.principal - d.repaid > 0 && d.due_date && d.due_date <= soon)
    .map((d) => ({ party: d.party, amount: d.principal - d.repaid, due: d.due_date as string, mine: d.direction === "borrowed" }));
}

export async function morningData(now: Date): Promise<MorningData> {
  const today = localYmd(now);
  const [balance, tasks, subs, debts, { plan, titles }, workouts, shoots, posts] = await Promise.all([
    getBalances(), getTasks(), getSubscriptions(true), getDebts(), getPlan(), getWorkouts(weekStartOf(today)), getShoots(today), getPosts(today),
  ]);
  const done = new Map<string, "gym" | "home">();
  for (const w of workouts) if (!done.has(w.done_on)) done.set(w.done_on, w.place);
  const overdue = tasks.filter((t) => t.repeat === "once" && !t.done_at && t.due_date < today).map((t) => toItem(t, now, t.due_date));
  const todayItems = tasks.filter((t) => occursOn(t, today) && !isDoneOn(t, today)).map((t) => toItem(t, now)).sort(byTime);
  const p = plan[dowOf(today)];
  const ws = weekStat(weekStartOf(today), plan, done);
  const planLabel = p === "gym" || p === "home" ? `bugun ${p === "gym" ? "zalda" : "uyda"}${titles[dowOf(today)] ? `: ${titles[dowOf(today)]}` : ""}` : p === "rest" ? "bugun dam kuni" : null;
  return {
    date: today, balance,
    overdue, today: todayItems,
    workout: ws.planned || done.size || planLabel ? { plan: planLabel, doneToday: done.has(today), weekDone: ws.done, weekPlanned: ws.planned } : null,
    shoots: shoots.filter((s) => s.shoot_date === today).map((s) => ({ title: s.topic, time: s.shoot_time, place: s.place })),
    posts: posts.filter((x) => x.post_date === today && x.status !== "posted").map((x) => ({ title: `${x.channel}: ${x.title}`, time: x.post_time })),
    subs: remindersFor(subs, now).map((r) => ({ title: r.sub.title, amount: r.sub.amount, when: whenText(r.daysLeft) })),
    debts: debtsDue(debts, today),
  };
}

const expensesOf = (tx: DayTx[]) => tx.filter((t) => t.type === "expense");

export async function checkinData(now: Date, slot: string): Promise<CheckinData> {
  const ex = expensesOf(await getDayTransactions(now));
  const last = ex[ex.length - 1];
  return {
    slot, count: ex.length, expense: ex.reduce((a, t) => a + t.amount, 0),
    last: last ? { time: hhmm(new Date(last.occurred_at)), text: last.category ?? last.note ?? "Xarajat", amount: last.amount } : null,
  };
}

export async function eveningData(now: Date): Promise<EveningData> {
  const today = localYmd(now);
  const tomorrow = addDaysYmd(today, 1);
  const [tx, stats, limit, balance, tasks, debts, { plan }, workouts, shoots, posts] = await Promise.all([
    getDayTransactions(now), getPeriodStats(now), getSetting("monthly_limit"), getBalances(), getTasks(), getDebts(), getPlan(), getWorkouts(today), getShoots(today), getPosts(today),
  ]);
  const byCat = new Map<string, number>();
  for (const t of expensesOf(tx)) byCat.set(t.category ?? "Boshqa", (byCat.get(t.category ?? "Boshqa") ?? 0) + t.amount);
  const doneToday = (t: Task) => (t.repeat === "once" ? !!t.done_at && localYmd(new Date(t.done_at)) === today : t.last_done_on === today);
  const w = workouts.find((x) => x.done_on === today);
  const p = plan[dowOf(today)];
  return {
    date: today, income: stats.day.income, expense: stats.day.expense,
    cats: [...byCat].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total),
    doneTasks: tasks.filter(doneToday).map((t) => toItem(t, now)).sort(byTime),
    leftTasks: tasks.filter((t) => occursOn(t, today) && !isDoneOn(t, today)).map((t) => toItem(t, now)).sort(byTime),
    overdueCount: tasks.filter((t) => t.repeat === "once" && !t.done_at && t.due_date < today).length,
    workout: w || (p && p !== "rest") ? { done: w ? { place: w.place, title: w.title, minutes: w.minutes } : null, planned: !!p && p !== "rest" } : null,
    monthPct: limit > 0 ? Math.round((stats.month.expense / limit) * 100) : null,
    balance,
    tomorrow: [
      ...tasks.filter((t) => occursOn(t, tomorrow) && !isDoneOn(t, tomorrow)).map((t) => toItem(t, now)),
      ...shoots.filter((s) => s.shoot_date === tomorrow).map((s) => ({ title: `Syomka: ${s.topic}`, time: s.shoot_time, place: s.place })),
      ...posts.filter((x) => x.post_date === tomorrow && x.status !== "posted").map((x) => ({ title: `Post: ${x.title}`, time: x.post_time })),
    ].sort(byTime),
    dueSoon: debtsDue(debts, today).map(({ party, amount, due }) => ({ party, amount, due })),
  };
}
