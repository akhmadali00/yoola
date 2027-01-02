import { Bot, InlineKeyboard } from "grammy";
import { appUrl, derivedSecret, env } from "./env";
import { db, must } from "./db";
import { parseMessage } from "./ai";
import { transcribe } from "./stt";
import { deleteDebt, deleteTransaction, getBalances, getDebts, getProjects, limitNotes, saveEntry } from "./finance";
import { fmt, fmtSom } from "./money";
import { ACCOUNT_LABEL, KIND_LABEL, type ParsedEntry, type ParsedTask, type ParsedWorkout } from "./types";
import { addTask, deleteTask, getTasks, setTaskDone } from "./tasks";
import { addWorkout, deleteWorkout } from "./sport";
import { groupOf, isDoneOn, localYmd, minutesLabel, occursOn, shownDate } from "./taskrules";
import { shortDate } from "./tz";
import { bar, entryCard, esc, num, som, taskCard, workoutCard, dayLabel } from "./messages";

const H = { parse_mode: "HTML" as const };

let bot: Bot | null = null;

function ownerId(): number {
  return Number(env("TELEGRAM_OWNER_ID"));
}

export async function sendToOwner(text: string, extra?: Parameters<Bot["api"]["sendMessage"]>[2]) {
  return getBot().api.sendMessage(ownerId(), text, extra);
}

export async function sendHtml(text: string, extra?: Parameters<Bot["api"]["sendMessage"]>[2]) {
  return sendToOwner(text, { parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...extra });
}

function describe(e: ParsedEntry): string {
  return entryCard({ kind: e.kind, kindLabel: KIND_LABEL[e.kind], amount: e.amount, existingDebt: e.existingDebt, accountLabel: ACCOUNT_LABEL[e.account === "cash" ? "cash" : "card"], category: e.category, project: e.project, party: e.party, due: e.due, note: e.note, occurredOn: e.occurredOn });
}

function pendingKeyboard(id: string, e: ParsedEntry): InlineKeyboard {
  const kb = new InlineKeyboard().text("✅ Tasdiqlash", `ok:${id}`).text("✖️ Bekor qilish", `no:${id}`);
  if (e.existingDebt) return kb;
  return kb.row().text(e.account === "cash" ? "💳 Kartadan deb o'zgartirish" : "💵 Naqd deb o'zgartirish", `ac:${id}`);
}

const REPEAT_LABEL = { once: null, daily: "Har kuni", every_other_day: "Kunora" } as const;
const dl = (ymd: string) => shortDate(new Date(`${ymd}T07:00:00Z`));

function describeTask(t: ParsedTask): string {
  return taskCard({ kind: t.kind, title: t.title, dateLabel: dl(t.date), time: t.time, place: t.place, repeatLabel: REPEAT_LABEL[t.repeat], reminders: t.reminders.map(minutesLabel) });
}

function describeWorkout(w: ParsedWorkout): string {
  return workoutCard({ place: w.place, title: w.title, minutes: w.minutes, dateLabel: dl(w.date) });
}

type Source = "bot_text" | "bot_voice";
type Pending = { entry?: ParsedEntry; task?: ParsedTask; workout?: ParsedWorkout; source: Source };

async function handleText(ctx: { reply: (t: string, o?: object) => Promise<unknown> }, text: string, source: Source) {
  const projects = (await getProjects()).map((p) => p.name);
  const parsed = await parseMessage(text, projects);
  if (!parsed.entries.length && !parsed.tasks.length && !parsed.workouts.length) {
    await ctx.reply("🤔 Tushunmadim. Masalan:\n<code>taksiga 25 ming</code>\n<code>ertaga 14:00 da Meros bilan uchrashuv</code>\n<code>bugun zalda 1 soat ko'krak mashqi qildim</code>", H);
    return;
  }
  const save = async (payload: Pending) => (must(await db().from("pending_actions").insert({ payload }).select("id").single()) as { id: string }).id;
  const ask = (id: string) => new InlineKeyboard().text("✅ Tasdiqlash", `ok:${id}`).text("✖️ Bekor qilish", `no:${id}`);
  for (const raw of parsed.entries) {
    const e: ParsedEntry = { ...raw, account: raw.account === "cash" ? "cash" : "card" };
    const id = await save({ entry: e, source });
    await ctx.reply(`🧠 <b>Tushundim</b>\n\n${describe(e)}`, { ...H, reply_markup: pendingKeyboard(id, e) });
  }
  for (const task of parsed.tasks) {
    const id = await save({ task, source });
    await ctx.reply(`🧠 <b>Tushundim</b>\n\n${describeTask(task)}`, { ...H, reply_markup: ask(id) });
  }
  for (const workout of parsed.workouts) {
    const id = await save({ workout, source });
    await ctx.reply(`🧠 <b>Tushundim</b>\n\n${describeWorkout(workout)}`, { ...H, reply_markup: ask(id) });
  }
}

async function tasksSummary(): Promise<string> {
  const today = localYmd(new Date());
  const open = (await getTasks())
    .filter((t) => (t.repeat === "once" ? !t.done_at : true))
    .map((t) => ({ t, date: shownDate(t, today) }))
    .filter(({ t, date }) => !isDoneOn(t, date) && groupOf(date, today) !== "later")
    .sort((a, b) => a.date.localeCompare(b.date) || (a.t.due_time ?? "99").localeCompare(b.t.due_time ?? "99"));
  if (!open.length) return "🌿 Bugun va ertaga uchun ochiq vazifa yo'q.";
  const names = { overdue: "⚠️ Muddati o'tgan", today: "📅 Bugun", tomorrow: "🗓 Ertaga", later: "" } as const;
  const icon = { task: "▫️", meeting: "🤝", visit: "📍" } as const;
  const lines: string[] = ["📋 <b>Vazifalar</b>"];
  let prev = "";
  for (const { t, date } of open) {
    const g = groupOf(date, today);
    if (g !== prev) { lines.push("", `<b>${names[g]}</b>`); prev = g; }
    lines.push(` ${icon[t.kind]} ${t.due_time ? `<code>${t.due_time}</code> ` : ""}${esc(t.title)}${t.place ? ` · ${esc(t.place)}` : ""}`);
  }
  return lines.join("\n");
}

export function getBot(): Bot {
  if (bot) return bot;
  const b = new Bot(env("TELEGRAM_BOT_TOKEN"));

  // Faqat egasi; boshqalarga faqat /id
  b.command("id", (ctx) => ctx.reply(`Sizning Telegram ID: ${ctx.from?.id}`));
  b.use(async (ctx, next) => {
    if (ctx.from?.id !== ownerId()) return;
    await next();
  });

  b.command("start", (ctx) =>
    ctx.reply("👋 <b>Salom, men Yoola.</b>\n\nYozing yoki ovoz yuboring:\n 💸 <code>taksiga 25 ming</code>\n 🤝 <code>ertaga 14:00 da uchrashuv, 1 soat oldin eslat</code>\n 🏋️ <code>bugun zalda 1 soat mashq qildim</code>\n\nBuyruqlar: /balans · /qarz · /vazifalar", {
      ...H,
      reply_markup: { inline_keyboard: [[{ text: "Yoola'ni ochish", web_app: { url: `${appUrl()}/mini` } }]] },
    }),
  );

  b.command("balans", async (ctx) => {
    const b = await getBalances();
    return ctx.reply(`💰 <b>Umumiy balans:</b> ${som(b.total)}\n   💳 Karta: ${som(b.card)}\n   💵 Naqd: ${som(b.cash)}`, H);
  });

  b.command("vazifalar", async (ctx) => ctx.reply(await tasksSummary(), H));

  b.command("qarz", async (ctx) => {
    const open = (await getDebts()).filter((d) => d.principal - d.repaid > 0);
    if (!open.length) return ctx.reply("🌿 Ochiq qarzlar yo'q.");
    const mine = open.filter((d) => d.direction === "borrowed");
    const theirs = open.filter((d) => d.direction === "lent");
    const line = (d: (typeof open)[number]) => ` ▫️ ${esc(d.party)}: <b>${num(d.principal - d.repaid)}</b>${d.due_date ? ` · muddat ${esc(d.due_date)}` : ""}`;
    const parts: string[] = ["🤝 <b>Qarzlar</b>"];
    if (mine.length) parts.push("", "📤 <b>Men qarzdorman:</b>", ...mine.map(line), `   Jami: <b>${som(mine.reduce((a, d) => a + d.principal - d.repaid, 0))}</b>`);
    if (theirs.length) parts.push("", "📥 <b>Menga qarzdor:</b>", ...theirs.map(line), `   Jami: <b>${som(theirs.reduce((a, d) => a + d.principal - d.repaid, 0))}</b>`);
    return ctx.reply(parts.join("\n"), H);
  });

  b.on("message:text", async (ctx) => {
    if (ctx.message.text.startsWith("/")) return;
    await handleText(ctx, ctx.message.text, "bot_text");
  });

  b.on("message:voice", async (ctx) => {
    await ctx.reply("🎧 Ovozni tinglayapman...");
    const file = await ctx.getFile();
    const res = await fetch(`https://api.telegram.org/file/bot${env("TELEGRAM_BOT_TOKEN")}/${file.file_path}`);
    const audio = new Uint8Array(await res.arrayBuffer());
    const text = await transcribe(audio);
    if (!text) return void ctx.reply("🤷 Ovozni tushuna olmadim, qayta yuboring yoki yozib bering.");
    await ctx.reply(`🎙 <i>${esc(text)}</i>`, H);
    await handleText(ctx, text, "bot_voice");
  });

  b.callbackQuery(/^(ok|no):(.+)$/, async (ctx) => {
    const [, action, id] = ctx.match;
    const row = must(await db().from("pending_actions").select("payload").eq("id", id).maybeSingle()) as { payload: Pending } | null;
    if (!row) return void ctx.answerCallbackQuery({ text: "Bu amal eskirgan" });
    must(await db().from("pending_actions").delete().eq("id", id));
    if (action === "no") {
      await ctx.editMessageText("✖️ Bekor qilindi.");
      return void ctx.answerCallbackQuery();
    }
    const p = row.payload;
    if (p.task) {
      const taskId = await addTask({ title: p.task.title, kind: p.task.kind, place: p.task.place, due_date: p.task.date, due_time: p.task.time, repeat: p.task.repeat, category: p.task.category, reminders: p.task.reminders });
      await ctx.editMessageText(`✅ <b>Saqlandi</b>\n\n${describeTask(p.task)}`, { ...H, reply_markup: new InlineKeyboard().text("🗑 O'chirish", `dt:${taskId}`) });
      return void ctx.answerCallbackQuery();
    }
    if (p.workout) {
      const wid = await addWorkout({ done_on: p.workout.date, place: p.workout.place, title: p.workout.title, minutes: p.workout.minutes }, p.source);
      await ctx.editMessageText(`✅ <b>Saqlandi</b>\n\n${describeWorkout(p.workout)}`, { ...H, reply_markup: new InlineKeyboard().text("🗑 O'chirish", `dw:${wid}`) });
      return void ctx.answerCallbackQuery();
    }
    if (!p.entry) return void ctx.answerCallbackQuery();
    const { id: txId, warning, debtOnly } = await saveEntry(p.entry, p.source);
    const notes = await limitNotes();
    const kb = new InlineKeyboard().text("🗑 O'chirish", `${debtOnly ? "dd" : "del"}:${txId}`);
    const extra = [warning, ...notes].filter(Boolean).map((x) => `⚠️ ${esc(String(x))}`);
    await ctx.editMessageText(`✅ <b>Saqlandi</b>\n\n${describe(p.entry)}${extra.length ? `\n\n${extra.join("\n")}` : ""}`, { ...H, reply_markup: kb });
    await ctx.answerCallbackQuery();
  });

  b.callbackQuery(/^dt:(.+)$/, async (ctx) => {
    await deleteTask(ctx.match[1]);
    await ctx.editMessageText("🗑 Vazifa o'chirildi.");
    await ctx.answerCallbackQuery();
  });

  b.callbackQuery(/^dw:(.+)$/, async (ctx) => {
    await deleteWorkout(ctx.match[1]);
    await ctx.editMessageText("🗑 Mashg'ulot o'chirildi.");
    await ctx.answerCallbackQuery();
  });

  // Eslatma ostidagi "Bajarildi" tugmasi
  b.callbackQuery(/^td:([^:]+):(\d{4}-\d{2}-\d{2})$/, async (ctx) => {
    await setTaskDone(ctx.match[1], true, ctx.match[2]);
    const old = ctx.callbackQuery.message && "text" in ctx.callbackQuery.message ? ctx.callbackQuery.message.text : "";
    await ctx.editMessageText(`✅ Bajarildi\n${esc(old ?? "")}`, H);
    await ctx.answerCallbackQuery({ text: "Bajarildi deb belgilandi" });
  });

  // Tasdiqlashdan oldin hisobni naqd/kartaga almashtirish
  b.callbackQuery(/^ac:(.+)$/, async (ctx) => {
    const id = ctx.match[1];
    const row = must(await db().from("pending_actions").select("payload").eq("id", id).maybeSingle()) as { payload: Pending } | null;
    if (!row || !row.payload.entry) return void ctx.answerCallbackQuery({ text: "Bu amal eskirgan" });
    const entry: ParsedEntry = { ...row.payload.entry, account: row.payload.entry.account === "cash" ? "card" : "cash" };
    must(await db().from("pending_actions").update({ payload: { ...row.payload, entry } }).eq("id", id));
    await ctx.editMessageText(`🧠 <b>Tushundim</b>\n\n${describe(entry)}`, { ...H, reply_markup: pendingKeyboard(id, entry) });
    await ctx.answerCallbackQuery();
  });

  b.callbackQuery(/^dd:(.+)$/, async (ctx) => {
    await deleteDebt(ctx.match[1]);
    await ctx.editMessageText("🗑 Qarz o'chirildi.");
    await ctx.answerCallbackQuery();
  });

  b.callbackQuery(/^del:(.+)$/, async (ctx) => {
    await deleteTransaction(ctx.match[1]);
    await ctx.editMessageText("🗑 Yozuv o'chirildi.");
    await ctx.answerCallbackQuery();
  });

  // Xarajat tekshiruvidagi "Hammasi yozilgan" tugmasi
  b.callbackQuery("ci:ok", async (ctx) => {
    const old = ctx.callbackQuery.message && "text" in ctx.callbackQuery.message ? ctx.callbackQuery.message.text : "";
    await ctx.editMessageText(`${esc(old ?? "")}\n\n👍 Yaxshi, hammasi yozilgan.`, H);
    await ctx.answerCallbackQuery();
  });

  // Yangi qurilmadan kirish tasdig'i
  b.callbackQuery(/^lc:(yes|no):(.+)$/, async (ctx) => {
    const [, ans, id] = ctx.match;
    const status = ans === "yes" ? "approved" : "denied";
    must(await db().from("login_challenges").update({ status }).eq("id", id).eq("status", "pending").gt("expires_at", new Date().toISOString()));
    await ctx.editMessageText(ans === "yes" ? "Kirish tasdiqlandi." : "Kirish bloklandi. Agar bu siz emas bo'lsangiz, parolni almashtiring.");
    await ctx.answerCallbackQuery();
  });

  b.catch((err) => console.error("bot xatosi", err.message));
  bot = b;
  return b;
}

export function webhookSecretOk(header: string | null): boolean {
  return !!header && !!process.env.SESSION_SECRET && header === derivedSecret("telegram-webhook");
}
