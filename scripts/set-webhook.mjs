// Telegram webhook, buyruqlar va menyu tugmasini o'rnatadi.
// Vercel'da production build oxirida o'zi ishga tushadi; qo'lda: npm run set-webhook
import { createHmac } from "node:crypto";

const onVercel = !!process.env.VERCEL;
if (onVercel && process.env.VERCEL_ENV !== "production") { console.log("[webhook] production emas, o'tkazib yuborildi"); process.exit(0); }

const token = process.env.TELEGRAM_BOT_TOKEN;
const session = process.env.SESSION_SECRET;
const host = process.env.APP_URL?.replace(/\/$/, "") || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
if (!token || !session || !host) {
  console.log("[webhook] TELEGRAM_BOT_TOKEN, SESSION_SECRET yoki manzil yo'q, o'tkazib yuborildi");
  process.exit(onVercel ? 0 : 1);
}
const secret = createHmac("sha256", session).update("telegram-webhook").digest("hex");

async function call(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  console.log("[webhook]", method, j.ok ? "OK" : j.description);
  return j.ok;
}

try {
  await call("setWebhook", { url: `${host}/api/telegram/webhook`, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
  await call("setMyCommands", { commands: [
    { command: "balans", description: "Hozirgi balans" },
    { command: "qarz", description: "Ochiq qarzlar" },
    { command: "id", description: "Telegram ID'ingiz" },
  ] });
  await call("setChatMenuButton", { menu_button: { type: "web_app", text: "Yoola", web_app: { url: `${host}/mini` } } });
} catch (e) {
  console.log("[webhook] xato:", e.message);
  if (!onVercel) process.exit(1);
}
