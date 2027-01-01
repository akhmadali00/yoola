import { Bot, InlineKeyboard } from "grammy";
import { appUrl, derivedSecret, env } from "./env";
import { db, must } from "./db";
import { parseEntries } from "./ai";
import { transcribe } from "./stt";
import { deleteDebt, deleteTransaction, getBalances, getDebts, getProjects, limitNotes, saveEntry } from "./finance";
import { fmt, fmtSom } from "./money";
import { ACCOUNT_LABEL, KIND_LABEL, type ParsedEntry } from "./types";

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

async function handleText(ctx: { reply: (t: string, o?: object) => Promise<unknown> }, text: string, source: "bot_text" | "bot_voice") {
  const projects = (await getProjects()).map((p) => p.name);
  const entries = await parseEntries(text, projects);
  if (!entries.length) {
    await ctx.reply("Pul bilan bog'liq yozuv topilmadi. Masalan: \"taksiga 25 ming\" yoki \"IMZO'dan 3 mln tushdi\".");
    return;
  }
  for (const raw of entries) {
    const e: ParsedEntry = { ...raw, account: raw.account === "cash" ? "cash" : "card" };
    const row = must(await db().from("pending_actions").insert({ payload: { entry: e, source } }).select("id").single()) as { id: string };
    await ctx.reply(`Tushundim:\n${describe(e)}`, { reply_markup: pendingKeyboard(row.id, e) });
  }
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
    ctx.reply("Salom, men Yoola. Xarajat yoki daromadni matn yoki ovozli xabar bilan yozing, men tushunib, tasdiqlash uchun ko'rsataman.\n\n/balans, /qarz buyruqlari ham bor.", {
      reply_markup: { inline_keyboard: [[{ text: "Yoola'ni ochish", web_app: { url: `${appUrl()}/mini` } }]] },
    }),
  );

  b.command("balans", async (ctx) => {
    const b = await getBalances();
    return ctx.reply(`Umumiy balans: ${fmtSom(b.total)}\nNaqd: ${fmtSom(b.cash)}\nKarta: ${fmtSom(b.card)}`);
  });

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
    const row = must(await db().from("pending_actions").select("payload").eq("id", id).maybeSingle()) as { payload: { entry: ParsedEntry; source: "bot_text" | "bot_voice" } } | null;
    if (!row) return void ctx.answerCallbackQuery({ text: "Bu amal eskirgan" });
    must(await db().from("pending_actions").delete().eq("id", id));
    if (action === "no") {
      await ctx.editMessageText("Bekor qilindi.");
      return void ctx.answerCallbackQuery();
    }
    const { id: txId, warning, debtOnly } = await saveEntry(row.payload.entry, row.payload.source);
    const notes = await limitNotes();
    const kb = new InlineKeyboard().text("O'chirish", `${debtOnly ? "dd" : "del"}:${txId}`);
    await ctx.editMessageText(`Saqlandi.\n${describe(row.payload.entry)}${warning ? `\n\n${warning}` : ""}${notes.length ? `\n\n${notes.join("\n")}` : ""}`, { reply_markup: kb });
    await ctx.answerCallbackQuery();
  });

  // Tasdiqlashdan oldin hisobni naqd/kartaga almashtirish
  b.callbackQuery(/^ac:(.+)$/, async (ctx) => {
    const id = ctx.match[1];
    const row = must(await db().from("pending_actions").select("payload").eq("id", id).maybeSingle()) as { payload: { entry: ParsedEntry; source: string } } | null;
    if (!row) return void ctx.answerCallbackQuery({ text: "Bu amal eskirgan" });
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
