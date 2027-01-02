import Link from "next/link";
import { FilterSelect } from "@/components/FilterSelect";
import { GoalForm } from "@/components/GoalForm";
import { GOAL_CATEGORIES, getGoals, goalPct, monthlyNeed } from "@/lib/goals";
import { fmt } from "@/lib/money";
import { localYmd } from "@/lib/taskrules";
import { goalDeleteAction, goalDoneAction, goalProgressAction } from "./actions";

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const monthLabel = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

export default async function Maqsadlar({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c = "" } = await searchParams;
  const today = localYmd(new Date());
  const all = await getGoals();
  const goals = all.filter((g) => !c || g.category === c);
  const open = all.filter((g) => !g.done_at);
  const totalBudget = open.reduce((a, g) => a + g.budget, 0);
  const monthly = open.reduce((a, g) => a + monthlyNeed(g, today), 0);
  const nearest = open.filter((g) => g.due_month).sort((a, b) => (a.due_month ?? "").localeCompare(b.due_month ?? ""))[0];

  return (
    <div className="stack">
      <h1>Maqsadlar</h1>
      <div className="grid g4">
        <div className="card hero"><div className="label mut">Umumiy byudjet</div><div className="big num" style={{ fontSize: 26 }}>{fmt(totalBudget)}</div></div>
        <div className="card"><div className="label">Bajarilgan</div><div className="big num" style={{ fontSize: 26 }}>{all.length - open.length} / {all.length}</div></div>
        <div className="card"><div className="label">Eng yaqin muddat</div><div className="num"><b>{nearest ? monthLabel(nearest.due_month!) : "-"}</b></div><div className="mut" style={{ fontSize: 13 }}>{nearest?.title}</div></div>
        <div className="card"><div className="label">Oyiga kerak</div><div className="big num" style={{ fontSize: 26 }}>{fmt(monthly)}</div></div>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ gap: 12 }}>
          <div className="tabs only-desktop" style={{ alignSelf: "flex-start", flexWrap: "wrap" }}>
            <Link href="/maqsadlar" className={c === "" ? "on" : ""}>Hammasi</Link>
            {GOAL_CATEGORIES.map((k) => <Link key={k} href={`/maqsadlar?c=${k}`} className={c === k ? "on" : ""}>{k}</Link>)}
          </div>
          <FilterSelect base="/maqsadlar" param="c" value={c} options={[["", "Hammasi"], ...GOAL_CATEGORIES.map((k): [string, string] => [k, k])]} />
          {goals.length === 0 && <p className="mut">Maqsad yo&apos;q. O&apos;ngdagi shakldan qo&apos;shing.</p>}
          {goals.map((g) => {
            const pct = goalPct(g);
            const need = monthlyNeed(g, today);
            return (
              <div key={g.id} className="tile stack" style={{ gap: 10, opacity: g.done_at ? 0.65 : 1 }}>
                <div className="row between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><span className="chip soft" style={{ background: "var(--card)" }}>{g.category}</span>{g.done_at && <span className="chip">Bajarildi</span>}</div>
                    <div style={{ fontWeight: 800, fontSize: 17, marginTop: 6 }}>{g.title}</div>
                    <div className="mut" style={{ fontSize: 13 }}>{[g.budget ? `Byudjet: ${fmt(g.budget)}` : "", g.due_month ? `Muddat: ${monthLabel(g.due_month)}` : "", need ? `Oyiga: ${fmt(need)}` : ""].filter(Boolean).join(" · ")}</div>
                  </div>
                  <div className="num" style={{ fontWeight: 800, fontSize: 22 }}>{pct}%</div>
                </div>
                <div className="bar"><i style={{ width: `${pct}%` }} /></div>
                {!g.done_at && (
                  <form action={goalProgressAction} className="inline">
                    <input type="hidden" name="id" value={g.id} />
                    {g.budget > 0 ? <input name="saved" inputMode="numeric" defaultValue={g.saved || ""} placeholder="Jamg'arilgan summa" /> : <input name="pct" type="number" min={0} max={100} defaultValue={g.pct} placeholder="Foiz" />}
                    <button className="btn ghost sm">Yangilash</button>
                  </form>
                )}
                <div className="row" style={{ gap: 8 }}>
                  <form action={goalDoneAction}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="done" value={g.done_at ? "0" : "1"} /><button className="btn acc sm">{g.done_at ? "Qayta ochish" : "Bajarildi"}</button></form>
                  <form action={goalDeleteAction}><input type="hidden" name="id" value={g.id} /><button className="btn ghost sm">O&apos;chirish</button></form>
                </div>
              </div>
            );
          })}
        </div>
        <div className="card"><h2 style={{ marginBottom: 12 }}>Yangi maqsad</h2><GoalForm /></div>
      </div>
    </div>
  );
}
