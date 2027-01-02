import { NextResponse } from "next/server";
import { syncProjects } from "@/lib/projectsync";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse("forbidden", { status: 403 });
  return NextResponse.json({ ok: true, reports: await syncProjects() });
}
