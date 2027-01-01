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

let bot: Bot | null = null;

function ownerId(): number {
  return Number(env("TELEGRAM_OWNER_ID"));
}

export async function sendToOwner(text: string, extra?: Parameters<Bot["api"]["sendMessage"]>[2]) {
  return getBot().api.sendMessage(ownerId(), text, extra);
}

function describe(e: ParsedEntry): string {
  const lines = [`${KIND_LABEL[e.kind]}${e.existingDebt ? " (eski qarz)" : ""}: ${fmtSom(e.amount)}`];
  lines.push(e.existingDebt ? "Balansga ta'sir qilmaydi" : `Hisob: ${ACCOUNT_LABEL[e.account === "cash" ? "cash" : "card"]}`);
  if (e.category) lines.push(`Turkum: ${e.category}`);
  if (e.project) lines.push(`Loyiha: ${e.project}`);
  if (e.party) lines.push(`Kim bilan: ${e.party}`);
  if (e.due) lines.push(`Muddat: ${e.due}`);
  if (e.note) lines.push(`Izoh: ${e.note}`);
  if (e.occurredOn) lines.push(`Sana: ${e.occurredOn}`);
  return lines.join("\n");
}

function pendingKeyboard(id: string, e: ParsedEntry): InlineKeyboard {
  const kb = new InlineKeyboard().text("Tasdiqlash", `ok:${id}`).text("Bekor qilish", `no:${id}`);
  if (e.existingDebt) return kb;
  return kb.row().text(e.account === "cash" ? "Kartadan deb o'zgartirish" : "Naqd deb o'zgartirish", `ac:${id}`);
}

const KIND_TASK = { task: "Vazifa", meeting: "Uchrashuv", visit: "Joyga borish" } as const;
const REPEAT_LABEL = { once: "Bir marta", daily: "Har kuni", every_other_day: "Kunora" } as const;

function describeTask(t: ParsedTask): string {
  const lines = [`${KIND_TASK[t.kind]}: ${t.title}`, `Sana: ${shortDate(new Date(`${t.date}T07:00:00Z`))}${t.time ? `, ${t.time}` : ""}`];
  if (t.place) lines.push(`Joy: ${t.place}`);
  if (t.repeat !== "once") lines.push(`Takrorlanishi: ${REPEAT_LABEL[t.repeat]}`);
  if (t.reminders.length) lines.push(`Eslatma: ${t.reminders.map(minutesLabel).join(", ")} oldin`);
  return lines.join("\n");
}

function describeWorkout(w: ParsedWorkout): string {
  const lines = [`Mashg'ulot: ${w.place === "gym" ? "Zalda" : "Uyda"}`];
  if (w.title) lines.push(`Nima: ${w.title}`);
  if (w.minutes) lines.push(`Davomiyligi: ${w.minutes} daqiqa`);
  lines.push(`Sana: ${shortDate(new Date(`${w.date}T07:00:00Z`))}`);
  return lines.join("\n");
}

type Source = "bot_text" | "bot_voice";
type Pending = { entry?: ParsedEntry; task?: ParsedTask; workout?: ParsedWorkout; source: Source };

async function handleText(ctx: { reply: (t: string, o?: object) => Promise<unknown> }, text: string, source: Source) {
  const projects = (await getProjects()).map((p) => p.name);
  const parsed = await parseMessage(text, projects);
  if (!parsed.entries.length && !parsed.tasks.length && !parsed.workouts.length) {
    await ctx.reply("Tushunmadim. Masalan: \"taksiga 25 ming\", \"ertaga 14:00 da Meros bilan uchrashuv\" yoki \"bugun zalda 1 soat ko'krak mashqi qildim\".");
    return;
  }
  const save = async (payload: Pending) => (must(await db().from("pending_actions").insert({ payload }).select("id").single()) as { id: string }).id;
  const ask = (id: string) => new InlineKeyboard().text("Tasdiqlash", `ok:${id}`).text("Bekor qilish", `no:${id}`);
  for (const raw of parsed.entries) {
    const e: ParsedEntry = { ...raw, account: raw.account === "cash" ? "cash" : "card" };
    const id = await save({ entry: e, source });
    await ctx.reply(`Tushundim:\n${describe(e)}`, { reply_markup: pendingKeyboard(id, e) });
  }
  for (const task of parsed.tasks) {
    const id = await save({ task, source });
    await ctx.reply(`Tushundim:\n${describeTask(task)}`, { reply_markup: ask(id) });
  }
  for (const workout of parsed.workouts) {
    const id = await save({ workout, source });
    await ctx.reply(`Tushundim:\n${describeWorkout(workout)}`, { reply_markup: ask(id) });
  }
}

async function tasksSummary(): Promise<string> {
  const today = localYmd(new Date());
  const open = (await getTasks())
    .filter((t) => (t.repeat === "once" ? !t.done_at : true))
    .map((t) => ({ t, date: shownDate(t, today) }))
    .filter(({ t, date }) => !isDoneOn(t, date) && groupOf(date, today) !== "later")
    .sort((a, b) => a.date.localeCompare(b.date) || (a.t.due_time ?? "99").localeCompare(b.t.due_time ?? "99"));
  if (!open.length) return "Bugun va ertaga uchun ochiq vazifa yo'q.";
  const names = { overdue: "Muddati o'tgan", today: "Bugun", tomorrow: "Ertaga", later: "" } as const;
  const lines: string[] = [];
  let prev = "";
  for (const { t, date } of open) {
    const g = groupOf(date, today);
    if (g !== prev) { lines.push(`${lines.length ? "\n" : ""}${names[g]}:`); prev = g; }
    lines.push(`  ${t.due_time ?? "--:--"} ${t.title}${t.place ? `, ${t.place}` : ""}`);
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
    ctx.reply("Salom, men Yoola. Yozing yoki ayting: pul yozuvi, vazifa yoki uchrashuv (eslatma bilan), sport mashg'uloti.\n\n/balans, /qarz, /vazifalar buyruqlari ham bor.", {
      reply_markup: { inline_keyboard: [[{ text: "Yoola'ni ochish", web_app: { url: `${appUrl()}/mini` } }]] },
    }),
  );

  b.command("balans", async (ctx) => {
    const b = await getBalances();
    return ctx.reply(`Umumiy balans: ${fmtSom(b.total)}\nNaqd: ${fmtSom(b.cash)}\nKarta: ${fmtSom(b.card)}`);
  });

  b.command("vazifalar", async (ctx) => ctx.reply(await tasksSummary()));

  b.command("qarz", async (ctx) => {
    const open = (await getDebts()).filter((d) => d.principal - d.repaid > 0);
    if (!open.length) return ctx.reply("Ochiq qarzlar yo'q.");
    const mine = open.filter((d) => d.direction === "borrowed");
    const theirs = open.filter((d) => d.direction === "lent");
    const line = (d: (typeof open)[number]) => `  ${d.party}: ${fmt(d.principal - d.repaid)}${d.due_date ? ` (muddat ${d.due_date})` : ""}`;
    const parts: string[] = [];
    if (mine.length) parts.push("Men qarzdorman:\n" + mine.map(line).join("\n"));
    if (theirs.length) parts.push("Menga qarzdor:\n" + theirs.map(line).join("\n"));
    return ctx.reply(parts.join("\n\n"));
  });

  b.on("message:text", async (ctx) => {
    if (ctx.message.text.startsWith("/")) return;
    await handleText(ctx, ctx.message.text, "bot_text");
  });

  b.on("message:voice", async (ctx) => {
    await ctx.reply("Ovozni tinglayapman...");
    const file = await ctx.getFile();
    const res = await fetch(`https://api.telegram.org/file/bot${env("TELEGRAM_BOT_TOKEN")}/${file.file_path}`);
    const audio = new Uint8Array(await res.arrayBuffer());
    const text = await transcribe(audio);
    if (!text) return void ctx.reply("Ovozni tushuna olmadim, qayta yuboring yoki yozib bering.");
    await ctx.reply(`Eshitdim: "${text}"`);
    await handleText(ctx, text, "bot_voice");
  });

  b.callbackQuery(/^(ok|no):(.+)$/, async (ctx) => {
    const [, action, id] = ctx.match;
    const row = must(await db().from("pending_actions").select("payload").eq("id", id).maybeSingle()) as { payload: Pending } | null;
    if (!row) return void ctx.answerCallbackQuery({ text: "Bu amal eskirgan" });
    must(await db().from("pending_actions").delete().eq("id", id));
    if (action === "no") {
      await ctx.editMessageText("Bekor qilindi.");
      return void ctx.answerCallbackQuery();
    }
    const p = row.payload;
    if (p.task) {
      const taskId = await addTask({ title: p.task.title, kind: p.task.kind, place: p.task.place, due_date: p.task.date, due_time: p.task.time, repeat: p.task.repeat, category: p.task.category, reminders: p.task.reminders });
      await ctx.editMessageText(`Saqlandi.\n${describeTask(p.task)}`, { reply_markup: new InlineKeyboard().text("O'chirish", `dt:${taskId}`) });
      return void ctx.answerCallbackQuery();
    }
    if (p.workout) {
      const wid = await addWorkout({ done_on: p.workout.date, place: p.workout.place, title: p.workout.title, minutes: p.workout.minutes }, p.source);
      await ctx.editMessageText(`Saqlandi.\n${describeWorkout(p.workout)}`, { reply_markup: new InlineKeyboard().text("O'chirish", `dw:${wid}`) });
      return void ctx.answerCallbackQuery();
    }
    if (!p.entry) return void ctx.answerCallbackQuery();
    const { id: txId, warning, debtOnly } = await saveEntry(p.entry, p.source);
    const notes = await limitNotes();
    const kb = new InlineKeyboard().text("O'chirish", `${debtOnly ? "dd" : "del"}:${txId}`);
    await ctx.editMessageText(`Saqlandi.\n${describe(p.entry)}${warning ? `\n\n${warning}` : ""}${notes.length ? `\n\n${notes.join("\n")}` : ""}`, { reply_markup: kb });
    await ctx.answerCallbackQuery();
  });

  b.callbackQuery(/^dt:(.+)$/, async (ctx) => {
    await deleteTask(ctx.match[1]);
    await ctx.editMessageText("Vazifa o'chirildi.");
    await ctx.answerCallbackQuery();
  });

  b.callbackQuery(/^dw:(.+)$/, async (ctx) => {
    await deleteWorkout(ctx.match[1]);
    await ctx.editMessageText("Mashg'ulot o'chirildi.");
    await ctx.answerCallbackQuery();
  });

  // Eslatma ostidagi "Bajarildi" tugmasi
  b.callbackQuery(/^td:([^:]+):(\d{4}-\d{2}-\d{2})$/, async (ctx) => {
    await setTaskDone(ctx.match[1], true, ctx.match[2]);
    const old = ctx.callbackQuery.message && "text" in ctx.callbackQuery.message ? ctx.callbackQuery.message.text : "";
    await ctx.editMessageText(`Bajarildi.\n${old ?? ""}`);
    await ctx.answerCallbackQuery({ text: "Bajarildi deb belgilandi" });
  });

  // Tasdiqlashdan oldin hisobni naqd/kartaga almashtirish
  b.callbackQuery(/^ac:(.+)$/, async (ctx) => {
    const id = ctx.match[1];
    const row = must(await db().from("pending_actions").select("payload").eq("id", id).maybeSingle()) as { payload: Pending } | null;
    if (!row || !row.payload.entry) return void ctx.answerCallbackQuery({ text: "Bu amal eskirgan" });
    const entry: ParsedEntry = { ...row.payload.entry, account: row.payload.entry.account === "cash" ? "card" : "cash" };
    must(await db().from("pending_actions").update({ payload: { ...row.payload, entry } }).eq("id", id));
    await ctx.editMessageText(`Tushundim:\n${describe(entry)}`, { reply_markup: pendingKeyboard(id, entry) });
    await ctx.answerCallbackQuery();
  });

  b.callbackQuery(/^dd:(.+)$/, async (ctx) => {
    await deleteDebt(ctx.match[1]);
    await ctx.editMessageText("Qarz o'chirildi.");
    await ctx.answerCallbackQuery();
  });

  b.callbackQuery(/^del:(.+)$/, async (ctx) => {
    await deleteTransaction(ctx.match[1]);
    await ctx.editMessageText("Yozuv o'chirildi.");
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
