import { NextResponse } from "next/server";
import { getBalance, getRecurring, getDebts } from "@/lib/finance";
import { fmt, fmtSom } from "@/lib/money";
import { sendToOwner } from "@/lib/telegram";
import { addDays, toLocal, ymd } from "@/lib/tz";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse("forbidden", { status: 403 });
  const now = new Date();
  const today = toLocal(now).getUTCDate();
  const tomorrow = toLocal(addDays(now, 1)).getUTCDate();
  const [balance, recurring, debts] = await Promise.all([getBalance(), getRecurring(), getDebts()]);
  const lines = ["Xayrli tong", `Balans: ${fmtSom(balance)}`];
  const pays = recurring.filter((r) => r.day_of_month === today || r.day_of_month === tomorrow);
  if (pays.length) lines.push("", "Yaqin to'lovlar:", ...pays.map((p) => `${p.title}: ${fmt(p.amount)} (${p.day_of_month === today ? "bugun" : "ertaga"})`));
  const soon = ymd(addDays(now, 3));
  const due = debts.filter((d) => d.principal - d.repaid > 0 && d.due_date && d.due_date <= soon);
  if (due.length) lines.push("", "Qarz muddatlari:", ...due.map((d) => `${d.party}: ${fmt(d.principal - d.repaid)} (${d.due_date})`));
  await sendToOwner(lines.join("\n"));
  return NextResponse.json({ ok: true });
}
