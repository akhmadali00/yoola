import { NextResponse } from "next/server";
import { morningData } from "@/lib/digest";
import { morningMessage } from "@/lib/messages";
import { sendHtml } from "@/lib/telegram";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse("forbidden", { status: 403 });
  await sendHtml(morningMessage(await morningData(new Date())));
  return NextResponse.json({ ok: true });
}
