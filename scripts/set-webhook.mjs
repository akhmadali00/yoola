// Telegram webhook, buyruqlar va menyu tugmasini o'rnatadi. Ishga tushirish: npm run set-webhook
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const app = process.env.APP_URL;
if (!token || !secret || !app) { console.error("TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET va APP_URL kerak."); process.exit(1); }

async function call(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  console.log(method, j.ok ? "OK" : j.description);
}

await call("setWebhook", { url: `${app}/api/telegram/webhook`, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
await call("setMyCommands", { commands: [
  { command: "balans", description: "Hozirgi balans" },
  { command: "qarz", description: "Ochiq qarzlar" },
  { command: "id", description: "Telegram ID'ingiz" },
] });
await call("setChatMenuButton", { menu_button: { type: "web_app", text: "Yoola", web_app: { url: `${app}/mini` } } });
