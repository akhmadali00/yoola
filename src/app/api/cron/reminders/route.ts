import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db, must } from "@/lib/db";
import { runReminders } from "@/lib/reminders";

export const runtime = "nodejs";
export const maxDuration = 30;

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const bearer = req.headers.get("authorization");
  let ok = !!secret && !!bearer && same(bearer, `Bearer ${secret}`);
  if (!ok) {
    // Supabase pg_cron har daqiqada ?k=<ping_token> bilan chaqiradi; token faqat bazada saqlanadi
    const k = new URL(req.url).searchParams.get("k") ?? "";
    const row = must(await db().from("settings").select("value").eq("key", "ping_token").maybeSingle()) as { value: string } | null;
    ok = !!row && k.length > 20 && same(k, row.value);
  }
  if (!ok) return new NextResponse("forbidden", { status: 403 });
  const sent = await runReminders();
  return NextResponse.json({ ok: true, sent });
}
