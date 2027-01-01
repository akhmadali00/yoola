import Link from "next/link";
import { QuickEntry } from "@/components/QuickEntry";
import { DebtForm } from "@/components/DebtForm";
import { getBalances, getCategoryBreakdown, getCategoryLimits, getDebts, getPeriodStats, getProjectTotals, getRecent, getSetting, getSubscriptions } from "@/lib/finance";
import { fmt } from "@/lib/money";
import { ACCOUNT_LABEL, EXPENSE_CATEGORIES, KIND_LABEL } from "@/lib/types";
import { nextDue } from "@/lib/subscriptions";
import { shortDate } from "@/lib/tz";
import { balancesAction, deleteDebtAction, deleteTxAction, limitAction, projectAction, repayAction, subscriptionAddAction, subscriptionRemoveAction, subscriptionToggleAction, subscriptionUpdateAction } from "./actions";

function Star() {
  return (
    <svg className="star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0Z" fill="currentColor" /></svg>
  );
}

const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

export default async function Moliya({ searchParams }: { searchParams: Promise<{ debt?: string }> }) {
  const { debt } = await searchParams;
  const tab: "borrowed" | "lent" = debt === "lent" ? "lent" : "borrowed";
  const [balance, stats, cats, limits, monthly, debts, subs, projects, recent] = await Promise.all([
    getBalances(), getPeriodStats(), getCategoryBreakdown(), getCategoryLimits(), getSetting("monthly_limit"), getDebts(), getSubscriptions(), getProjectTotals(), getRecent(12),
  ]);
  const open = debts.filter((d) => d.principal - d.repaid > 0);
  const sum = (dir: string) => open.filter((d) => d.direction === dir).reduce((a, d) => a + d.principal - d.repaid, 0);
  const shown = open.filter((d) => d.direction === tab);
  const maxPeriod = Math.max(stats.day.income, stats.day.expense, stats.week.income, stats.week.expense, stats.month.income, stats.month.expense, 1);
  const subsTotal = subs.filter((s) => s.active).reduce((a, s) => a + s.amount, 0);
  const limitOf = (c: string) => Number(limits.find((l) => l.category === c)?.monthly_limit ?? 0);

  return (
    <div className="stack">
      <h1>Moliya</h1>

      <div className="grid g2">
        <div className="card hero">
          <Star />
          <div className="label mut">Umumiy balans</div>
          <div className="big num">{fmt(balance.total)} <span style={{ fontSize: 16 }}>so&apos;m</span></div>
          <div className="grid g2" style={{ marginTop: 14, gap: 10 }}>
            {([["cash", balance.cash], ["card", balance.card]] as const).map(([k, v]) => (
              <div key={k} style={{ background: "rgba(255,255,255,.12)", borderRadius: 18, padding: "10px 14px" }}>
                <div className="label mut">{ACCOUNT_LABEL[k]}</div>
                <div className="num" style={{ fontWeight: 800, fontSize: 20 }}>{fmt(v)}</div>
              </div>
            ))}
          </div>
          {monthly > 0 && (
            <div style={{ marginTop: 14 }}>
              <div className="row between"><span>Oylik limit</span><b>{pct(stats.month.expense, monthly)}%</b></div>
              <div className="bar" style={{ marginTop: 6, background: "rgba(255,255,255,.2)" }}><i style={{ width: `${pct(stats.month.expense, monthly)}%`, background: "var(--acc)" }} /></div>
            </div>
          )}
          <details style={{ marginTop: 14 }}>
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>Balansni to&apos;g&apos;rilash</summary>
            <p className="mut" style={{ margin: "8px 0" }}>Hozir qo&apos;lingizdagi haqiqiy summani yozing. Bo&apos;sh qoldirilgani o&apos;zgarmaydi.</p>
            <form action={balancesAction} className="inline">
              <input name="cash" placeholder={`Naqd (hozir ${fmt(balance.cash)})`} style={{ background: "rgba(255,255,255,.15)", color: "inherit" }} />
              <input name="card" placeholder={`Karta (hozir ${fmt(balance.card)})`} style={{ background: "rgba(255,255,255,.15)", color: "inherit" }} />
              <button className="btn acc sm">Saqlash</button>
            </form>
          </details>
        </div>
        <QuickEntry />
      </div>

      <div className="card">
        <h2>Kirim va chiqim</h2>
        <div className="stack" style={{ marginTop: 12 }}>
          {([["Bugun", stats.day], ["Shu hafta", stats.week], ["Shu oy", stats.month]] as const).map(([name, f]) => (
            <div key={name}>
              <div className="row between"><b>{name}</b><span className="mut num">+{fmt(f.income)} / −{fmt(f.expense)}</span></div>
              <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${pct(f.income, maxPeriod)}%` }} /></div>
              <div className={`bar warn`} style={{ marginTop: 4 }}><i style={{ width: `${pct(f.expense, maxPeriod)}%` }} /></div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>Turkumlar (shu oy)</h2>
          <div className="stack" style={{ marginTop: 12 }}>
            {cats.length === 0 && <span className="mut">Hali chiqim yo&apos;q</span>}
            {cats.map((c) => (
              <div key={c.category}>
                <div className="row between"><span>{c.category}</span><b className="num">{fmt(c.total)}</b></div>
                <div className="bar" style={{ marginTop: 4 }}><i style={{ width: `${pct(c.total, cats[0].total)}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2>Limitlar</h2>
          <div className="stack" style={{ marginTop: 12 }}>
            {EXPENSE_CATEGORIES.map((c) => {
              const lim = limitOf(c);
              const spent = cats.find((x) => x.category === c)?.total ?? 0;
              const p = pct(spent, lim);
              return (
                <div key={c}>
                  <div className="row between"><span>{c}</span><span className="mut num">{fmt(spent)} / {lim ? fmt(lim) : "limit yo'q"}</span></div>
                  {lim > 0 && <div className={`bar ${p >= 80 ? "warn" : ""}`} style={{ marginTop: 4 }}><i style={{ width: `${p}%` }} /></div>}
                </div>
              );
            })}
            <form action={limitAction} className="inline">
              <select name="category" defaultValue="__monthly">
                <option value="__monthly">Umumiy oylik limit</option>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input name="limit" placeholder="Limit (0 = o'chirish)" required />
              <button className="btn acc sm">Saqlash</button>
            </form>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row between">
          <h2>Qarzlar</h2>
          <div className="tabs">
            <Link href="/moliya?debt=borrowed" className={tab === "borrowed" ? "on" : ""}>Men qarzdorman · {fmt(sum("borrowed"))}</Link>
            <Link href="/moliya?debt=lent" className={tab === "lent" ? "on" : ""}>Menga qarzdor · {fmt(sum("lent"))}</Link>
          </div>
        </div>
        <table style={{ marginTop: 10 }}>
          <thead><tr><th>Kim</th><th className="r">Qoldiq</th><th>Muddat</th><th>{tab === "borrowed" ? "To'lash" : "Qaytarildi"}</th><th /></tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={4} className="mut">Ochiq qarz yo&apos;q</td></tr>}
            {shown.map((d) => (
              <tr key={d.id}>
                <td><b>{d.party}</b></td>
                <td className="r num">{fmt(d.principal - d.repaid)}</td>
                <td>{d.due_date ?? "-"}</td>
                <td>
                  <form action={repayAction} className="inline" style={{ flexWrap: "nowrap" }}>
                    <input type="hidden" name="id" value={d.id} />
                    <input name="amount" placeholder="Summa" style={{ minWidth: 90 }} required />
                    <select name="account" defaultValue="card" aria-label="Hisob" style={{ minWidth: 86 }}><option value="card">Karta</option><option value="cash">Naqd</option></select>
                    <button className="btn ghost sm">OK</button>
                  </form>
                </td>
                <td className="r"><form action={deleteDebtAction}><input type="hidden" name="id" value={d.id} /><button className="btn ghost sm" aria-label="Qarzni o'chirish" title="Qarz qatorini o'chirish">×</button></form></td>
              </tr>
            ))}
          </tbody>
        </table>
        <DebtForm dir={tab} />
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="row between">
            <h2>Obunalar</h2>
            <span className="mut num">Oyiga: <b>{fmt(subsTotal)}</b> so&apos;m</span>
          </div>
          <p className="mut" style={{ marginTop: 2 }}>To&apos;lovga 3, 2 va 1 kun qolganda hamda to&apos;lov kuni Telegram&apos;da eslatma keladi.</p>
          <div className="stack" style={{ marginTop: 10, gap: 10 }}>
            {subs.length === 0 && <span className="mut">Hali obuna yo&apos;q</span>}
            {subs.map((r) => {
              const nd = nextDue(r.day_of_month);
              return (
                <div className="tile" key={r.id} style={{ opacity: r.active ? 1 : 0.55 }}>
                  <div className="row between">
                    <div>
                      <b>{r.title}</b>{!r.active && <span className="chip soft" style={{ marginLeft: 8 }}>to&apos;xtatilgan</span>}
                      <div className="mut">har oyning {r.day_of_month}-kuni{r.active && ` · keyingisi ${shortDate(new Date(`${nd.date}T07:00:00Z`))}, ${nd.daysLeft === 0 ? "bugun" : `${nd.daysLeft} kun qoldi`}`}</div>
                    </div>
                    <b className="num">{fmt(r.amount)}</b>
                  </div>
                  <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                    <form action={subscriptionToggleAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(!r.active)} /><button className="btn ghost sm">{r.active ? "To'xtatish" : "Davom ettirish"}</button></form>
                    <form action={subscriptionRemoveAction}><input type="hidden" name="id" value={r.id} /><button className="btn ghost sm">O&apos;chirish</button></form>
                  </div>
                  <details style={{ marginTop: 8 }}>
                    <summary style={{ cursor: "pointer", fontWeight: 700 }}>Tahrirlash</summary>
                    <form action={subscriptionUpdateAction} className="inline" style={{ marginTop: 8 }}>
                      <input type="hidden" name="id" value={r.id} />
                      <input name="title" defaultValue={r.title} required />
                      <input name="amount" defaultValue={String(r.amount)} required />
                      <input name="day" type="number" min={1} max={31} defaultValue={r.day_of_month} required />
                      <button className="btn acc sm">Saqlash</button>
                    </form>
                  </details>
                </div>
              );
            })}
          </div>
          <form action={subscriptionAddAction} className="inline" style={{ marginTop: 12 }}>
            <input name="title" placeholder="Nomi (Netflix)" required />
            <input name="amount" placeholder="Summa (50 ming)" required />
            <input name="day" type="number" min={1} max={31} placeholder="Oyning kuni" required />
            <button className="btn acc sm">Qo&apos;shish</button>
          </form>
        </div>

        <div className="card">
          <h2>Loyihalar (shu oy)</h2>
          <table style={{ marginTop: 8 }}>
            <thead><tr><th>Loyiha</th><th className="r">Tushum</th><th className="r">Chiqim</th><th className="r">Sof foyda</th></tr></thead>
            <tbody>
              {projects.length === 0 && <tr><td colSpan={4} className="mut">Loyiha qo&apos;shing</td></tr>}
              {projects.map((p) => (
                <tr key={p.id}><td><b>{p.name}</b></td><td className="r num">{fmt(p.income)}</td><td className="r num">{fmt(p.expense)}</td><td className="r num in">{fmt(p.income - p.expense)}</td></tr>
              ))}
            </tbody>
          </table>
          <form action={projectAction} className="inline" style={{ marginTop: 12 }}>
            <input name="name" placeholder="Yangi loyiha nomi" required />
            <button className="btn acc sm">Qo&apos;shish</button>
          </form>
        </div>
      </div>

      <div className="card">
        <h2>So&apos;nggi yozuvlar</h2>
        <table style={{ marginTop: 8 }}>
          <thead><tr><th>Sana</th><th>Tur</th><th>Hisob</th><th>Turkum</th><th>Loyiha</th><th>Izoh</th><th className="r">Summa</th><th /></tr></thead>
          <tbody>
            {recent.length === 0 && <tr><td colSpan={7} className="mut">Hali yozuv yo&apos;q</td></tr>}
            {recent.map((t) => {
              const inn = ["income", "loan_in", "repay_in"].includes(t.type);
              return (
                <tr key={t.id}>
                  <td>{shortDate(new Date(t.occurred_at))}</td>
                  <td><span className="chip soft">{KIND_LABEL[t.type]}</span></td>
                  <td>{ACCOUNT_LABEL[t.account]}</td>
                  <td>{t.category ?? "-"}</td>
                  <td>{t.project ?? "-"}</td>
                  <td>{t.note ?? ""}</td>
                  <td className={`r num ${inn ? "in" : "out"}`}>{inn ? "+" : "−"}{fmt(t.amount)}</td>
                  <td className="r"><form action={deleteTxAction}><input type="hidden" name="id" value={t.id} /><button className="btn ghost sm" aria-label="O'chirish">×</button></form></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
