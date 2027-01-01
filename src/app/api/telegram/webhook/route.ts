import { webhookCallback } from "grammy";
import { getBot, webhookSecretOk } from "@/lib/telegram";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!webhookSecretOk(req.headers.get("x-telegram-bot-api-secret-token"))) {
    return new Response("forbidden", { status: 403 });
  }
  return webhookCallback(getBot(), "std/http")(req);
}
