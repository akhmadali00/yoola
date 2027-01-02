import Link from "next/link";
import { getBalance, getDebts, getPeriodStats, getRecent, getSetting } from "@/lib/finance";
import { fmt } from "@/lib/money";
import { KIND_LABEL } from "@/lib/types";
import { shortDate } from "@/lib/tz";
import { TaskItem } from "@/components/TaskItem";
import { getTasks } from "@/lib/tasks";
import { isDoneOn, localYmd, occursOn } from "@/lib/taskrules";

export default async function Bugun() {
  const [balance, stats, limit, debts, recent] = await Promise.all([getBalance(), getPeriodStats(), getSetting("monthly_limit"), getDebts(), getRecent(5)]);
  const open = debts.filter((d) => d.principal - d.repaid > 0);
  const owed = open.filter((d) => d.direction === "borrowed").reduce((a, d) => a + d.principal - d.repaid, 0);
  const lent = open.filter((d) => d.direction === "lent").reduce((a, d) => a + d.principal - d.repaid, 0);
  const today = localYmd(new Date());
  const todays = (await getTasks()).filter((t) => occursOn(t, today) || (t.repeat === "once" && !t.done_at && t.due_date < today)).sort((a, b) => Number(isDoneOn(a, today)) - Number(isDoneOn(b, today)) || (a.due_time ?? "99").localeCompare(b.due_time ?? "99"));
  const p = limit > 0 ? Math.round((stats.month.expense / limit) * 100) : null;

  return (
    <div className="stack">
      <h1>Bugun</h1>
      <div className="grid g4">
        <div className="card hero"><div className="label mut">Balans</div><div className="big num" style={{ fontSize: 28 }}>{fmt(balance)}</div></div>
        <div className="card"><div className="label">Bugun chiqim</div><div className="big num" style={{ fontSize: 28 }}>{fmt(stats.day.expense)}</div></div>
        <div className="card"><div className="label">Oylik limit</div><div className="big num" style={{ fontSize: 28 }}>{p === null ? "-" : `${p}%`}</div></div>
        <div className="card"><div className="label">Qarzlar</div><div className="num"><b>−{fmt(owed)}</b> <span className="mut">/</span> <b className="in">+{fmt(lent)}</b></div></div>
      </div>
      <div className="card">
        <div className="row between"><h2>Bugungi vazifalar</h2><Link href="/vazifalar" className="chip">Vazifalar</Link></div>
        <div className="stack" style={{ gap: 8, marginTop: 10 }}>
          {todays.length === 0 && <span className="mut">Bugun uchun vazifa yo&apos;q</span>}
          {todays.slice(0, 8).map((t) => <TaskItem key={t.id} t={t} date={t.repeat === "once" ? t.due_date : today} done={isDoneOn(t, today)} compact />)}
        </div>
      </div>
      <div className="card">
        <div className="row between"><h2>So&apos;nggi yozuvlar</h2><Link href="/moliya" className="chip">Moliya</Link></div>
        <table style={{ marginTop: 8 }}>
          <tbody>
            {recent.length === 0 && <tr><td className="mut">Telegram botga yozib birinchi yozuvni qo&apos;shing</td></tr>}
            {recent.map((t) => {
              const inn = ["income", "loan_in", "repay_in"].includes(t.type);
              return <tr key={t.id}><td>{shortDate(new Date(t.occurred_at))}</td><td>{KIND_LABEL[t.type]}</td><td>{t.category ?? t.note ?? ""}</td><td className={`r num ${inn ? "in" : "out"}`}>{inn ? "+" : "−"}{fmt(t.amount)}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
