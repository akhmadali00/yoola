import { NextResponse } from "next/server";
import { getBalances, getDebts, getSubscriptions } from "@/lib/finance";
import { fmt, fmtSom } from "@/lib/money";
import { remindersFor, whenText } from "@/lib/subscriptions";
import { agendaLines } from "@/lib/reminders";
import { sendToOwner } from "@/lib/telegram";
import { addDays, ymd } from "@/lib/tz";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse("forbidden", { status: 403 });
  const now = new Date();
  const [bal, subs, debts] = await Promise.all([getBalances(), getSubscriptions(true), getDebts()]);
  const lines = ["Xayrli tong", `Balans: ${fmtSom(bal.total)} (naqd ${fmt(bal.cash)}, karta ${fmt(bal.card)})`];
  lines.push(...(await agendaLines(now)));
  const pays = remindersFor(subs, now);
  if (pays.length) lines.push("", "Obuna to'lovlari:", ...pays.map((p) => `${p.sub.title}: ${fmt(p.sub.amount)} (${whenText(p.daysLeft)})`));
  const soon = ymd(addDays(now, 3));
  const due = debts.filter((d) => d.principal - d.repaid > 0 && d.due_date && d.due_date <= soon);
  if (due.length) lines.push("", "Qarz muddatlari:", ...due.map((d) => `${d.party}: ${fmt(d.principal - d.repaid)} (${d.due_date})`));
  await sendToOwner(lines.join("\n"));
  return NextResponse.json({ ok: true });
}
