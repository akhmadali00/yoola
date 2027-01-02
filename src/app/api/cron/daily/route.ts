import { NextResponse } from "next/server";
import { eveningData } from "@/lib/digest";
import { eveningMessage } from "@/lib/messages";
import { sendHtml } from "@/lib/telegram";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse("forbidden", { status: 403 });
  await sendHtml(eveningMessage(await eveningData(new Date())));
  return NextResponse.json({ ok: true });
}
