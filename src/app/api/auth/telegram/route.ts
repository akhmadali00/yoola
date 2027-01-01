import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, miniAppCookieOptions, signSession, verifyTelegramInitData } from "@/lib/auth";
import { env } from "@/lib/env";
import { db } from "@/lib/db";

export const runtime = "nodejs";

// Telegram Mini App: imzosi tekshirilgan initData va egasining ID'si bo'lsa kiradi.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { initData?: string } | null;
  if (!body?.initData) return NextResponse.json({ error: "initData yo'q" }, { status: 400 });
  const id = verifyTelegramInitData(body.initData, env("TELEGRAM_BOT_TOKEN"));
  if (id === null || id !== Number(env("TELEGRAM_OWNER_ID"))) return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
  (await cookies()).set(SESSION_COOKIE, await signSession(), miniAppCookieOptions(SESSION_DAYS));
  const { count } = await db().from("owner").select("id", { count: "exact", head: true });
  return NextResponse.json({ status: "ok", needsOwner: (count ?? 0) === 0 });
}
