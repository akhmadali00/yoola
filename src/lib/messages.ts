// Telegram xabarlari (HTML). Sof funksiyalar: ma'lumot kiradi, matn chiqadi.

export const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const num = (n: number): string => (n < 0 ? "−" : "") + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
export const som = (n: number): string => `${num(n)} so'm`;
const B = (s: string): string => `<b>${esc(s)}</b>`;
const I = (s: string): string => `<i>${esc(s)}</i>`;

const WEEKDAY = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
const MONTH = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
/** "2027-01-02" -> "2-yanvar, shanba" */
export function dayLabel(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  return `${d.getUTCDate()}-${MONTH[d.getUTCMonth()]}, ${WEEKDAY[d.getUTCDay()]}`;
}
export const shortDay = (ymd: string): string => { const d = new Date(`${ymd}T00:00:00Z`); return `${d.getUTCDate()}-${MONTH[d.getUTCMonth()].slice(0, 3)}`; };

/** ▰▰▰▱▱▱▱▱▱▱ */
export function bar(pct: number, len = 10): string {
  const filled = Math.max(0, Math.min(len, Math.round((pct / 100) * len)));
  return "▰".repeat(filled) + "▱".repeat(len - filled);
}

export const CATEGORY_EMOJI: Record<string, string> = { "Oziq-ovqat": "🍽", Transport: "🚕", "Aloqa va internet": "📱", "Ish xarajatlari": "💼", Boshqa: "🧾" };
const catEmoji = (c: string): string => CATEGORY_EMOJI[c] ?? "🧾";
const KIND_EMOJI = { task: "✅", meeting: "🤝", visit: "📍" } as const;
const KIND_NAME = { task: "Vazifa", meeting: "Uchrashuv", visit: "Joyga borish" } as const;

export interface Item { title: string; time?: string | null; place?: string | null; kind?: "task" | "meeting" | "visit"; isNew?: boolean; date?: string }
const itemLine = (it: Item): string => {
  const head = `${it.time ? `<code>${esc(it.time)}</code> ` : ""}${it.kind && it.kind !== "task" ? `${KIND_NAME[it.kind]}: ` : ""}${esc(it.title)}`;
  return ` ${it.kind ? KIND_EMOJI[it.kind] : "▫️"} ${head}${it.place ? ` · ${esc(it.place)}` : ""}${it.date ? ` (${shortDay(it.date)})` : ""}${it.isNew ? " 🆕" : ""}`;
};

export interface Balances { total: number; cash: number; card: number }
const balanceBlock = (b: Balances): string => `💰 ${B("Balans")}: ${B(som(b.total))}\n   💳 Karta ${num(b.card)} · 💵 Naqd ${num(b.cash)}`;

// ===== Ertalabki xabar =====
export interface MorningData {
  date: string; balance: Balances;
  overdue: Item[]; today: Item[];
  workout: { plan: string | null; doneToday: boolean; weekDone: number; weekPlanned: number } | null;
  shoots: Item[]; posts: Item[];
  subs: { title: string; amount: number; when: string }[];
  debts: { party: string; amount: number; due: string; mine: boolean }[];
}

export function morningMessage(d: MorningData): string {
  const out: string[] = [`☀️ ${B("Xayrli tong!")}`, I(dayLabel(d.date)), "", balanceBlock(d.balance), ""];
  const hasPlan = d.overdue.length || d.today.length;
  out.push(`📋 ${B("Bugungi reja")}`);
  if (d.overdue.length) out.push(`⚠️ ${B("Muddati o'tgan")} (${d.overdue.length}):`, ...d.overdue.map(itemLine));
  if (d.today.length) out.push(...(d.overdue.length ? [`📅 ${B("Bugun")} (${d.today.length}):`] : []), ...d.today.map(itemLine));
  if (!hasPlan) out.push(" Bugun uchun vazifa yo'q, kun bo'sh 🌿");
  if (d.workout) {
    const w = d.workout;
    out.push("", `🏋️ ${B("Sport")}: ${w.doneToday ? "bugun bajarilgan ✅" : w.plan ? esc(w.plan) : "bugun reja yo'q"}${w.weekPlanned ? ` · hafta ${w.weekDone}/${w.weekPlanned}` : ""}`);
  }
  if (d.shoots.length) out.push("", `🎬 ${B("Syomkalar")}:`, ...d.shoots.map(itemLine));
  if (d.posts.length) out.push("", `📲 ${B("Postlar")}:`, ...d.posts.map(itemLine));
  if (d.subs.length) out.push("", `🔁 ${B("Obuna to'lovlari")}:`, ...d.subs.map((s) => ` ▫️ ${esc(s.title)}: ${num(s.amount)} (${esc(s.when)})`));
  if (d.debts.length) out.push("", `🤝 ${B("Qarz muddatlari")}:`, ...d.debts.map((x) => ` ▫️ ${esc(x.party)}: ${num(x.amount)} · ${esc(x.due)} ${x.mine ? "(men to'layman)" : "(menga qaytadi)"}`));
  out.push("", "Kuningiz barakali o'tsin 💪");
  return out.join("\n");
}

// ===== Kun davomidagi xarajat tekshiruvi =====
export interface CheckinData { count: number; expense: number; last: { time: string; text: string; amount: number } | null; slot: string }

export function checkinMessage(d: CheckinData): string {
  const out = [`🧾 ${B("Xarajatlar tekshiruvi")}`];
  if (d.count === 0) out.push("", "Bugun hali bitta ham xarajat yozilmagan 🤔");
  else out.push("", `Bugun hozircha: ${B(som(d.expense))} ${I(`(${d.count} ta yozuv)`)}`);
  if (d.last) out.push(`So'nggisi: <code>${esc(d.last.time)}</code> ${esc(d.last.text)} ${num(d.last.amount)}`);
  out.push("", "Unutib qoldirgan xarajat bormi? Shunchaki yozing yoki ovoz yuboring:", `<code>taksiga 25 ming</code>`);
  return out.join("\n");
}

// ===== Kechki hisobot =====
export interface EveningData {
  date: string; income: number; expense: number; cats: { category: string; total: number }[];
  doneTasks: Item[]; leftTasks: Item[]; overdueCount: number;
  workout: { done: { place: string; title: string | null; minutes: number | null } | null; planned: boolean } | null;
  monthPct: number | null; balance: Balances;
  tomorrow: Item[]; dueSoon: { party: string; amount: number; due: string }[];
}

export function eveningMessage(d: EveningData): string {
  const out = [`🌙 ${B("Kun yakuni")}`, I(dayLabel(d.date)), ""];
  out.push(`💸 Chiqim: ${B(som(d.expense))}`, `💰 Kirim: ${B(som(d.income))}`);
  if (d.cats.length) {
    const max = Math.max(...d.cats.map((c) => c.total), 1);
    out.push("", `📊 ${B("Xarajatlar turkumi")}:`, ...d.cats.slice(0, 5).map((c) => ` ${catEmoji(c.category)} ${esc(c.category)} ${num(c.total)}  ${bar((c.total / max) * 100, 6)}`));
  } else out.push("", "Bugun xarajat yozilmagan.");
  out.push("", `✅ ${B("Bajarilgan")} (${d.doneTasks.length})`);
  out.push(...(d.doneTasks.length ? d.doneTasks.slice(0, 8).map(itemLine) : [" Bugun hali vazifa bajarilmagan"]));
  if (d.leftTasks.length || d.overdueCount) out.push("", `⏳ ${B("Qolgan")} (${d.leftTasks.length + d.overdueCount})`, ...d.leftTasks.slice(0, 6).map(itemLine), ...(d.overdueCount ? [` ⚠️ Muddati o'tgan: ${d.overdueCount} ta`] : []));
  if (d.workout) {
    const w = d.workout.done;
    out.push("", `🏋️ ${B("Sport")}: ${w ? `${w.place === "gym" ? "zalda" : "uyda"}${w.title ? `, ${esc(w.title)}` : ""}${w.minutes ? `, ${w.minutes} daq` : ""} ✅` : d.workout.planned ? "reja bor edi, bajarilmadi ❌" : "bugun dam kuni"}`);
  }
  if (d.monthPct !== null) out.push("", `📅 Oylik limit: ${bar(d.monthPct)} ${d.monthPct}%`);
  out.push("", balanceBlock(d.balance));
  if (d.tomorrow.length) out.push("", `🗓 ${B("Ertaga")}:`, ...d.tomorrow.slice(0, 6).map(itemLine));
  if (d.dueSoon.length) out.push("", `🤝 ${B("Yaqin qarz muddatlari")}:`, ...d.dueSoon.map((x) => ` ▫️ ${esc(x.party)}: ${num(x.amount)} · ${esc(x.due)}`));
  out.push("", "Yaxshi dam oling 😴");
  return out.join("\n");
}

// ===== Eslatma va tasdiqlash xabarlari =====
export function reminderMessage(e: { label: string; title: string; when: string; left: string; place?: string | null }): string {
  const icon = e.label === "Syomka" ? "🎬" : e.label === "Post" ? "📲" : e.label === "Uchrashuv" ? "🤝" : e.label === "Joyga borish" ? "📍" : "⏰";
  return [`${icon} ${B(e.label)}: ${esc(e.title)}`, `🕒 ${esc(e.when)} · ${B(`${e.left} qoldi`)}`, ...(e.place ? [`📍 ${esc(e.place)}`] : [])].join("\n");
}

const TX_EMOJI: Record<string, string> = { income: "💰", expense: "💸", loan_in: "🤝", loan_out: "🤝", repay_out: "↩️", repay_in: "↪️" };
export function entryCard(e: { kind: string; kindLabel: string; amount: number; existingDebt?: boolean; accountLabel?: string | null; category: string | null; project: string | null; party: string | null; due: string | null; note: string | null; occurredOn: string | null }): string {
  const out = [`${TX_EMOJI[e.kind] ?? "🧾"} ${B(`${e.kindLabel}${e.existingDebt ? " (eski qarz)" : ""}`)}  ${B(som(e.amount))}`];
  out.push(e.existingDebt ? "ℹ️ Balansga ta'sir qilmaydi" : `${e.accountLabel === "Naqd" ? "💵" : "💳"} ${esc(e.accountLabel ?? "Karta")}`);
  if (e.category) out.push(`${catEmoji(e.category)} ${esc(e.category)}`);
  if (e.project) out.push(`📁 ${esc(e.project)}`);
  if (e.party) out.push(`👤 ${esc(e.party)}`);
  if (e.due) out.push(`⏳ Muddat: ${esc(e.due)}`);
  if (e.note) out.push(`📝 ${esc(e.note)}`);
  if (e.occurredOn) out.push(`📅 ${esc(e.occurredOn)}`);
  return out.join("\n");
}

export function taskCard(t: { kind: "task" | "meeting" | "visit"; title: string; dateLabel: string; time: string | null; place: string | null; repeatLabel: string | null; reminders: string[] }): string {
  const out = [`${KIND_EMOJI[t.kind]} ${B(KIND_NAME[t.kind])}: ${esc(t.title)}`, `📅 ${esc(t.dateLabel)}${t.time ? `, <code>${esc(t.time)}</code>` : ""}`];
  if (t.place) out.push(`📍 ${esc(t.place)}`);
  if (t.repeatLabel) out.push(`🔁 ${esc(t.repeatLabel)}`);
  if (t.reminders.length) out.push(`🔔 Eslatma: ${esc(t.reminders.join(", "))} oldin`);
  return out.join("\n");
}

export function workoutCard(w: { place: "gym" | "home"; title: string | null; minutes: number | null; dateLabel: string }): string {
  const out = [`🏋️ ${B("Mashg'ulot")}: ${w.place === "gym" ? "zalda" : "uyda"}`];
  if (w.title) out.push(`💪 ${esc(w.title)}`);
  if (w.minutes) out.push(`⏱ ${w.minutes} daqiqa`);
  out.push(`📅 ${esc(w.dateLabel)}`);
  return out.join("\n");
}
