import { NextResponse } from "next/server";
import { getBalance, getCategoryBreakdown, getDebts, getPeriodStats, getSetting } from "@/lib/finance";
import { fmt, fmtSom } from "@/lib/money";
import { sendToOwner } from "@/lib/telegram";
import { addDays, ymd } from "@/lib/tz";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}` || !process.env.CRON_SECRET) return new NextResponse("forbidden", { status: 403 });
  const now = new Date();
  const [stats, balance, limit, cats, debts] = await Promise.all([getPeriodStats(now), getBalance(), getSetting("monthly_limit"), getCategoryBreakdown(now), getDebts()]);
  const lines = [
    "Kunlik hisobot",
    `Bugun: kirim ${fmt(stats.day.income)}, chiqim ${fmt(stats.day.expense)}`,
    `Shu oy: kirim ${fmt(stats.month.income)}, chiqim ${fmt(stats.month.expense)}`,
  ];
  if (limit > 0) lines.push(`Oylik limit: ${Math.round((stats.month.expense / limit) * 100)}% ishlatildi`);
  if (cats[0]) lines.push(`Eng katta turkum: ${cats[0].category} (${fmt(cats[0].total)})`);
  lines.push(`Balans: ${fmtSom(balance)}`);
  const soon = ymd(addDays(now, 3));
  const due = debts.filter((d) => d.principal - d.repaid > 0 && d.due_date && d.due_date <= soon);
  if (due.length) lines.push("", "Yaqin muddatli qarzlar:", ...due.map((d) => `${d.party}: ${fmt(d.principal - d.repaid)} (${d.due_date})`));
  await sendToOwner(lines.join("\n"));
  return NextResponse.json({ ok: true });
}
