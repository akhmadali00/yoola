import { db, must } from "./db";
import { addDays, addMonths, startOfLocalDay, startOfLocalMonth, startOfLocalWeek, dayStartFromYmd } from "./tz";
import type { Account, DebtRow, ParsedEntry, TxType } from "./types";

const IN_TYPES: TxType[] = ["income", "loan_in", "repay_in"];

export async function getSetting(key: string): Promise<number> {
  const r = must(await db().from("settings").select("value").eq("key", key).maybeSingle());
  return r ? Number((r as { value: string }).value) : 0;
}
export async function setSetting(key: string, value: number): Promise<void> {
  must(await db().from("settings").upsert({ key, value: String(value) }));
}

export async function getBalance(): Promise<number> {
  return Number(must(await db().rpc("balance_total")) ?? 0);
}

export interface Balances { total: number; cash: number; card: number }

export async function getBalances(): Promise<Balances> {
  const rows = (must(await db().rpc("balance_by_account")) ?? []) as { account: Account; balance: number }[];
  const cash = Number(rows.find((r) => r.account === "cash")?.balance ?? 0);
  const card = Number(rows.find((r) => r.account === "card")?.balance ?? 0);
  return { total: cash + card, cash, card };
}

/** Hozirgi haqiqiy naqd va karta qoldig'ini kiritganda boshlang'ich qoldiqlarni shunga moslaydi. */
export async function correctBalances(target: { cash?: number | null; card?: number | null }): Promise<void> {
  const now = await getBalances();
  if (target.cash != null) await setSetting("opening_cash", (await getSetting("opening_cash")) + (target.cash - now.cash));
  if (target.card != null) await setSetting("opening_card", (await getSetting("opening_card")) + (target.card - now.card));
}

export interface Flow { income: number; expense: number }

async function flowBetween(from: Date, to: Date): Promise<Flow> {
  const rows = must(await db().rpc("flow_by_bucket", { _from: from.toISOString(), _to: to.toISOString(), _bucket: "year" })) as { income: number; expense: number }[] | null;
  // "year" bo'lagi oraliq bir nechta yilni qamrasa ham yig'indisini olamiz
  return (rows ?? []).reduce((a, r) => ({ income: a.income + Number(r.income), expense: a.expense + Number(r.expense) }), { income: 0, expense: 0 });
}

export async function getPeriodStats(now = new Date()) {
  const dayStart = startOfLocalDay(now);
  const weekStart = startOfLocalWeek(now);
  const monthStart = startOfLocalMonth(now);
  const end = addDays(dayStart, 1);
  const [day, week, month] = await Promise.all([flowBetween(dayStart, end), flowBetween(weekStart, end), flowBetween(monthStart, end)]);
  return { day, week, month };
}

export interface DayTx { id: string; occurred_at: string; type: TxType; amount: number; category: string | null; note: string | null }
export async function getDayTransactions(now = new Date()): Promise<DayTx[]> {
  const from = startOfLocalDay(now);
  const rows = (must(await db().from("transactions").select("id,occurred_at,type,amount,category,note").gte("occurred_at", from.toISOString()).lt("occurred_at", addDays(from, 1).toISOString()).order("occurred_at")) ?? []) as DayTx[];
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

export async function getCategoryBreakdown(now = new Date()) {
  const from = startOfLocalMonth(now);
  const rows = must(await db().rpc("expense_by_category", { _from: from.toISOString(), _to: addMonths(from, 1).toISOString() })) as { category: string; total: number }[] | null;
  return (rows ?? []).map((r) => ({ category: r.category, total: Number(r.total) }));
}

export async function getProjectTotals(now = new Date()) {
  const from = startOfLocalMonth(now);
  const rows = must(await db().rpc("project_totals", { _from: from.toISOString(), _to: addMonths(from, 1).toISOString() })) as { project_id: string; name: string; income: number; expense: number }[] | null;
  return (rows ?? []).map((r) => ({ id: r.project_id, name: r.name, income: Number(r.income), expense: Number(r.expense) }));
}

export async function getDebts(): Promise<DebtRow[]> {
  const rows = must(await db().rpc("debts_with_remaining")) as DebtRow[] | null;
  return (rows ?? []).map((r) => ({ ...r, principal: Number(r.principal), repaid: Number(r.repaid) }));
}

export async function getProjects() {
  return (must(await db().from("projects").select("id,name").order("name")) ?? []) as { id: string; name: string }[];
}

export async function getCategoryLimits() {
  return (must(await db().from("category_limits").select("category,monthly_limit")) ?? []) as { category: string; monthly_limit: number }[];
}

export interface Subscription { id: string; title: string; amount: number; day_of_month: number; active: boolean }

export async function getSubscriptions(onlyActive = false): Promise<Subscription[]> {
  let q = db().from("subscriptions").select("id,title,amount,day_of_month,active").order("day_of_month").order("title");
  if (onlyActive) q = q.eq("active", true);
  return ((must(await q) ?? []) as Subscription[]).map((r) => ({ ...r, amount: Number(r.amount) }));
}

export async function getRecent(limit = 12) {
  const rows = must(await db().from("transactions").select("id,occurred_at,type,amount,category,note,source,account,projects(name)").order("occurred_at", { ascending: false }).limit(limit)) as unknown as {
    id: string; occurred_at: string; type: TxType; amount: number; category: string | null; note: string | null; source: string; account: Account; projects: { name: string } | null;
  }[] | null;
  return (rows ?? []).map((r) => ({ ...r, amount: Number(r.amount), project: r.projects?.name ?? null }));
}

/** Loyiha nomini topadi (katta-kichik harfga qaramay), topilmasa null. */
export async function findProjectId(name: string | null): Promise<string | null> {
  if (!name) return null;
  const all = await getProjects();
  const n = name.trim().toLowerCase();
  return all.find((p) => p.name.toLowerCase() === n)?.id ?? all.find((p) => p.name.toLowerCase().includes(n) || n.includes(p.name.toLowerCase()))?.id ?? null;
}

export async function createProject(name: string) {
  const r = must(await db().from("projects").insert({ name: name.trim() }).select("id").single()) as { id: string };
  return r.id;
}

/** Tasdiqlangan yozuvni bazaga saqlaydi. Qarz turlari qarz qatorini ham yaratadi/yangilaydi. */
export async function saveEntry(e: ParsedEntry, source: "web" | "bot_text" | "bot_voice"): Promise<{ id: string; warning?: string; debtOnly?: boolean }> {
  // Eski qarz: faqat qarz qatori, balansga ta'sir qiladigan pul harakati yo'q
  if (e.existingDebt && (e.kind === "loan_in" || e.kind === "loan_out")) {
    const d = must(await db().from("debts").insert({
      direction: e.kind === "loan_in" ? "borrowed" : "lent",
      party: (e.party ?? "Noma'lum").trim(),
      principal: e.amount,
      due_date: e.due,
    }).select("id").single()) as { id: string };
    return { id: d.id, debtOnly: true };
  }
  const projectId = await findProjectId(e.project);
  let debtId: string | null = null;
  let warning: string | undefined;

  if (e.kind === "loan_in" || e.kind === "loan_out") {
    const d = must(await db().from("debts").insert({
      direction: e.kind === "loan_in" ? "borrowed" : "lent",
      party: e.party ?? "Noma'lum",
      principal: e.amount,
      due_date: e.due,
    }).select("id").single()) as { id: string };
    debtId = d.id;
  } else if (e.kind === "repay_out" || e.kind === "repay_in") {
    const dir = e.kind === "repay_out" ? "borrowed" : "lent";
    const open = (await getDebts()).filter((d) => d.direction === dir && d.principal - d.repaid > 0);
    const p = (e.party ?? "").toLowerCase();
    const match = open.find((d) => p && d.party.toLowerCase().includes(p)) ?? (open.length === 1 ? open[0] : undefined);
    if (match) {
      debtId = match.id;
      if (e.amount > match.principal - match.repaid) warning = `Diqqat: qoldiq ${match.principal - match.repaid} so'm edi, siz undan ko'p kiritdingiz.`;
    } else {
      warning = "Qaysi qarzga tegishli ekani aniqlanmadi, yozuv qarzga bog'lanmadi.";
    }
  }

  const occurred = e.occurredOn ? new Date(dayStartFromYmd(e.occurredOn).getTime() + 12 * 3600 * 1000) : new Date();
  const row = must(await db().from("transactions").insert({
    occurred_at: occurred.toISOString(),
    type: e.kind,
    amount: e.amount,
    category: e.kind === "expense" || e.kind === "income" ? e.category : null,
    note: e.note ?? (e.party ? e.party : null),
    project_id: projectId,
    debt_id: debtId,
    source,
    account: e.account === "cash" ? "cash" : "card",
  }).select("id").single()) as { id: string };
  return { id: row.id, warning };
}

export async function deleteTransaction(id: string) {
  const tx = must(await db().from("transactions").select("type,debt_id").eq("id", id).maybeSingle()) as { type: TxType; debt_id: string | null } | null;
  must(await db().from("transactions").delete().eq("id", id));
  // Qarz olish/berish yozuvi o'chsa, unga to'lov yozilmagan bo'lsa qarz qatori ham o'chadi
  if (tx?.debt_id && (tx.type === "loan_in" || tx.type === "loan_out")) {
    const left = must(await db().from("transactions").select("id").eq("debt_id", tx.debt_id).limit(1)) as { id: string }[] | null;
    if (!left?.length) must(await db().from("debts").delete().eq("id", tx.debt_id));
  }
}

/** Tasdiqdan keyin: oylik limit va turkum limiti ogohlantirishlari. */
export async function limitNotes(now = new Date()): Promise<string[]> {
  const notes: string[] = [];
  const [stats, monthly, cats, breakdown] = await Promise.all([getPeriodStats(now), getSetting("monthly_limit"), getCategoryLimits(), getCategoryBreakdown(now)]);
  if (monthly > 0) {
    const pct = Math.round((stats.month.expense / monthly) * 100);
    notes.push(`Oylik limit: ${pct}% ishlatildi`);
  }
  for (const c of cats) {
    const spent = breakdown.find((b) => b.category === c.category)?.total ?? 0;
    const pct = Math.round((spent / Number(c.monthly_limit)) * 100);
    if (pct >= 80) notes.push(`${c.category}: limitning ${pct}% ishlatildi`);
  }
  return notes;
}

export { IN_TYPES };

export async function repayDebt(debtId: string, amount: number, account: Account = "card"): Promise<void> {
  const d = (await getDebts()).find((x) => x.id === debtId);
  if (!d) throw new Error("Qarz topilmadi");
  const left = d.principal - d.repaid;
  if (amount <= 0 || amount > left) throw new Error(`Summa 1 dan ${left} gacha bo'lishi kerak`);
  must(await db().from("transactions").insert({
    type: d.direction === "borrowed" ? "repay_out" : "repay_in",
    amount,
    debt_id: d.id,
    note: d.party,
    source: "web",
    account,
  }));
}

export async function setCategoryLimit(category: string, limit: number): Promise<void> {
  if (limit <= 0) must(await db().from("category_limits").delete().eq("category", category));
  else must(await db().from("category_limits").upsert({ category, monthly_limit: limit }));
}

export async function addSubscription(title: string, amount: number, day: number): Promise<void> {
  must(await db().from("subscriptions").insert({ title: title.trim(), amount, day_of_month: day }));
}

export async function updateSubscription(id: string, patch: { title?: string; amount?: number; day_of_month?: number; active?: boolean }): Promise<void> {
  must(await db().from("subscriptions").update(patch).eq("id", id));
}

export async function removeSubscription(id: string): Promise<void> {
  must(await db().from("subscriptions").delete().eq("id", id));
}

/** Avvaldan mavjud qarz: qarz qatori yaratiladi, lekin balansga ta'sir qiladigan pul harakati yozilmaydi. */
export async function addExistingDebt(direction: "borrowed" | "lent", party: string, amount: number, due: string | null): Promise<void> {
  must(await db().from("debts").insert({ direction, party: party.trim(), principal: amount, due_date: due }));
}

/** Qarz qatorini o'chiradi. To'lov qilingan bo'lsa, o'chirishga yo'l qo'yilmaydi. */
export async function deleteDebt(id: string): Promise<string | null> {
  const d = (await getDebts()).find((x) => x.id === id);
  if (!d) return null;
  if (d.repaid > 0) return "Bu qarz bo'yicha to'lov yozilgan, avval to'lov yozuvlarini o'chiring.";
  must(await db().from("debts").delete().eq("id", id));
  return null;
}
