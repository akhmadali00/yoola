import { InlineKeyboard } from "grammy";
import { db, must } from "./db";
import { getTasks } from "./tasks";
import { getPosts, getShoots } from "./work";
import { addDaysYmd, dueReminders, isDoneOn, localYmd, minutesLabel, occursOn, shownDate, taskEvents, type EventLike } from "./taskrules";
import { sendToOwner } from "./telegram";
import { shortDate } from "./tz";

export async function allEvents(now: Date): Promise<EventLike[]> {
  const today = localYmd(now);
  const [tasks, posts, shoots] = await Promise.all([getTasks(), getPosts(today), getShoots(today)]);
  const events = taskEvents(tasks, now);
  for (const p of posts) {
    if (p.status === "posted" || !p.post_time || p.post_date > addDaysYmd(today, 1)) continue;
    events.push({ source: "post", id: p.id, title: `${p.channel}: ${p.title}`, label: "Post", place: null, date: p.post_date, time: p.post_time, reminders: [120, 60] });
  }
  for (const s of shoots) {
    if (!s.shoot_time || s.shoot_date > addDaysYmd(today, 2)) continue;
    events.push({ source: "shoot", id: s.id, title: s.topic, label: "Syomka", place: s.place, date: s.shoot_date, time: s.shoot_time, reminders: [1440, 60] });
  }
  return events;
}

/** Vaqti kelgan eslatmalarni Telegramga yuboradi. Har daqiqada chaqiriladi, takror yubormaydi. */
export async function runReminders(now = new Date()): Promise<number> {
  const events = await allEvents(now);
  if (!events.length) return 0;
  const since = new Date(now.getTime() - 3 * 86400000).toISOString();
  const sentRows = (must(await db().from("reminders_sent").select("key").gte("sent_at", since)) ?? []) as { key: string }[];
  const due = dueReminders(events, now, new Set(sentRows.map((r) => r.key)));
  let n = 0;
  for (const r of due) {
    const ins = await db().from("reminders_sent").insert({ key: r.key });
    if (ins.error) continue; // boshqa chaqiruv allaqachon yuborgan
    const e = r.event;
    const when = e.date === localYmd(now) ? e.time : `${shortDate(new Date(`${e.date}T07:00:00Z`))}, ${e.time}`;
    const left = Math.max(1, Math.round((r.at.getTime() - now.getTime()) / 60000));
    const shown = Math.abs(left - r.minutes) <= 2 ? r.minutes : left; // kech qolgan bo'lsa haqiqiy qolgan vaqtni yozamiz
    const lines = [`${e.label}: ${e.title}`, `${when}, ${minutesLabel(shown)} qoldi`];
    if (e.place) lines.push(`Joy: ${e.place}`);
    const kb = e.source === "task" ? new InlineKeyboard().text("Bajarildi", `td:${e.id}:${e.date}`) : undefined;
    try {
      await sendToOwner(lines.join("\n"), kb ? { reply_markup: kb } : undefined);
      n++;
    } catch (err) {
      await db().from("reminders_sent").delete().eq("key", r.key); // yuborilmadi: keyingi daqiqada qayta uriniladi
      console.error("eslatma yuborilmadi", err instanceof Error ? err.message : err);
    }
  }
  if (now.getUTCMinutes() === 0) await db().from("reminders_sent").delete().lt("sent_at", new Date(now.getTime() - 7 * 86400000).toISOString());
  return n;
}

/** Ertalabki xabar uchun bugungi reja */
export async function agendaLines(now: Date): Promise<string[]> {
  const today = localYmd(now);
  const [tasks, posts, shoots] = await Promise.all([getTasks(), getPosts(today), getShoots(today)]);
  const lines: string[] = [];
  const open = tasks
    .filter((t) => occursOn(t, today) && !isDoneOn(t, today))
    .sort((a, b) => (a.due_time ?? "99").localeCompare(b.due_time ?? "99"));
  const overdue = tasks.filter((t) => t.repeat === "once" && !t.done_at && t.due_date < today);
  if (open.length || overdue.length) {
    lines.push("", "Bugungi vazifalar:");
    for (const t of overdue) lines.push(`  ${t.title} (muddati o'tgan: ${shortDate(new Date(`${t.due_date}T07:00:00Z`))})`);
    for (const t of open) lines.push(`  ${t.due_time ?? "--:--"} ${t.title}${t.place ? `, ${t.place}` : ""}`);
  }
  const sh = shoots.filter((s) => s.shoot_date === today);
  if (sh.length) lines.push("", "Syomkalar:", ...sh.map((s) => `  ${s.shoot_time ?? "--:--"} ${s.topic}${s.place ? `, ${s.place}` : ""}`));
  const ps = posts.filter((p) => p.post_date === today && p.status !== "posted");
  if (ps.length) lines.push("", "Bugungi postlar:", ...ps.map((p) => `  ${p.post_time ?? "--:--"} ${p.channel}: ${p.title}`));
  return lines;
}

export { shownDate };
