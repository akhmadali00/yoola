import { MetricForm, WorkoutForm } from "@/components/SportForms";
import { getHeight, getMetrics, getPlan, getTargetWeight, getWorkouts } from "@/lib/sport";
import { cellFor, discipline, dowOf, plannedDays, weekStartOf, weekStat, weekStreak, type Cell } from "@/lib/sportrules";
import { addDaysYmd, localYmd } from "@/lib/taskrules";
import { shortDate } from "@/lib/tz";
import { metricDeleteAction, planAction, workoutDeleteAction } from "./actions";

const DOW = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const CELL_STYLE: Record<Cell, { bg: string; fg: string; mark: string }> = {
  gym: { bg: "var(--bar)", fg: "#fff", mark: "Z" },
  home: { bg: "var(--acc)", fg: "#10210C", mark: "U" },
  missed: { bg: "var(--rose)", fg: "#6b2a0f", mark: "×" },
  today: { bg: "var(--card)", fg: "var(--ink)", mark: "•" },
  future: { bg: "var(--tile)", fg: "var(--mut)", mark: "" },
  rest: { bg: "var(--tile)", fg: "var(--mut)", mark: "–" },
  none: { bg: "var(--tile)", fg: "var(--mut)", mark: "" },
};
const dateLabel = (ymd: string) => shortDate(new Date(`${ymd}T07:00:00Z`));

function Dot({ cell, label }: { cell: Cell; label?: string }) {
  const s = CELL_STYLE[cell];
  return (
    <div title={label} style={{ width: 34, height: 34, borderRadius: "50%", background: s.bg, color: s.fg, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 13, border: cell === "today" ? "2px solid var(--bar)" : "none" }}>{s.mark}</div>
  );
}

function Chart({ points }: { points: { d: string; w: number }[] }) {
  if (points.length < 2) return <p className="mut">Grafik uchun kamida 2 ta o&apos;lchov kerak.</p>;
  const W = 520, H = 140, P = 18;
  const ws = points.map((p) => p.w);
  const min = Math.min(...ws) - 1, max = Math.max(...ws) + 1;
  const x = (i: number) => P + (i * (W - 2 * P)) / (points.length - 1);
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.w).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Vazn grafigi" style={{ width: "100%", height: "auto" }}>
      <path d={path} fill="none" stroke="var(--bar)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => <circle key={p.d} cx={x(i)} cy={y(p.w)} r={4} fill="var(--bar)"><title>{`${dateLabel(p.d)}: ${p.w} kg`}</title></circle>)}
      <text x={P} y={H - 2} fontSize="11" fill="var(--mut)">{dateLabel(points[0].d)}</text>
      <text x={W - P} y={H - 2} fontSize="11" fill="var(--mut)" textAnchor="end">{dateLabel(points[points.length - 1].d)}</text>
    </svg>
  );
}

export default async function Sport() {
  const today = localYmd(new Date());
  const from = addDaysYmd(weekStartOf(today), -21);
  const [workouts, { plan, titles }, metrics, target, height] = await Promise.all([getWorkouts(addDaysYmd(today, -90)), getPlan(), getMetrics(), getTargetWeight(), getHeight()]);
  const done = new Map<string, "gym" | "home">();
  for (const w of workouts) if (!done.has(w.done_on)) done.set(w.done_on, w.place);
  const ws = weekStartOf(today);
  const week = weekStat(ws, plan, done);
  const disc = discipline(today, 30, plan, done);
  const streak = weekStreak(today, plan, done);
  const last = metrics[metrics.length - 1];
  const h = last?.height_cm ?? height;
  const bmi = last && h ? Math.round((last.weight_kg / ((h / 100) ** 2)) * 10) / 10 : null;
  const hasPlan = plannedDays(plan) > 0;

  return (
    <div className="stack">
      <h1>Sport</h1>
      <div className="grid g2">
        <div className="card hero">
          <div className="label mut">Shu hafta</div>
          <div className="big num">{week.done}{week.planned ? ` / ${week.planned}` : ""}</div>
          <div className="mut">{week.planned ? "mashg'ulot bajarildi" : "Haftalik reja hali kiritilmagan"}</div>
          <div className="row" style={{ marginTop: 14, gap: 8 }}>
            {Array.from({ length: 7 }, (_, i) => { const d = addDaysYmd(ws, i); return <div key={d} className="stack" style={{ gap: 4, alignItems: "center" }}><Dot cell={cellFor(d, today, plan, done)} label={dateLabel(d)} /><span className="mut" style={{ fontSize: 11 }}>{DOW[i]}</span></div>; })}
          </div>
        </div>
        <div className="card">
          <div className="grid g2" style={{ gap: 12 }}>
            <div className="tile"><div className="label">30 kunlik intizom</div><div className="big num" style={{ fontSize: 30 }}>{disc.pct === null ? "-" : `${disc.pct}%`}</div><div className="mut" style={{ fontSize: 13 }}>{disc.done} / {disc.planned}</div></div>
            <div className="tile"><div className="label">Ketma-ket hafta</div><div className="big num" style={{ fontSize: 30 }}>{streak}</div><div className="mut" style={{ fontSize: 13 }}>reja to&apos;liq bajarilgan</div></div>
          </div>
          <div className="row" style={{ marginTop: 14, flexWrap: "wrap", gap: 10, fontSize: 13 }}>
            {(["gym", "home", "missed", "rest"] as Cell[]).map((c) => <span key={c} className="row" style={{ gap: 6 }}><Dot cell={c} /> {c === "gym" ? "Zalda" : c === "home" ? "Uyda" : c === "missed" ? "O'tkazib yuborilgan" : "Dam"}</span>)}
          </div>
        </div>
      </div>

      <div className="card">
        <h2>So&apos;nggi 4 hafta</h2>
        <div className="stack" style={{ gap: 8, marginTop: 12 }}>
          {Array.from({ length: 4 }, (_, wk) => {
            const s = addDaysYmd(from, wk * 7);
            return <div key={s} className="row" style={{ gap: 8, flexWrap: "wrap" }}><span className="mut" style={{ width: 56, fontSize: 12 }}>{dateLabel(s)}</span>{Array.from({ length: 7 }, (_, i) => { const d = addDaysYmd(s, i); return <Dot key={d} cell={cellFor(d, today, plan, done)} label={dateLabel(d)} />; })}</div>;
          })}
        </div>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ gap: 12 }}>
          <h2>Mashg&apos;ulot qo&apos;shish</h2>
          <WorkoutForm today={today} />
          <p className="mut" style={{ margin: 0, fontSize: 13 }}>Botga ham yozishingiz mumkin: &quot;bugun zalda 1 soat ko&apos;krak mashqi qildim&quot;.</p>
          <table>
            <tbody>
              {workouts.slice(0, 8).map((w) => (
                <tr key={w.id}>
                  <td>{dateLabel(w.done_on)}</td><td>{w.place === "gym" ? "Zalda" : "Uyda"}</td><td>{[w.title, w.minutes ? `${w.minutes} daq` : ""].filter(Boolean).join(", ")}</td>
                  <td className="r"><form action={workoutDeleteAction}><input type="hidden" name="id" value={w.id} /><button className="btn ghost sm">O&apos;chirish</button></form></td>
                </tr>
              ))}
              {workouts.length === 0 && <tr><td className="mut">Hali mashg&apos;ulot yo&apos;q</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card stack" style={{ gap: 12 }}>
          <h2>Haftalik reja</h2>
          <form key={JSON.stringify([plan, titles])} action={planAction} className="stack" style={{ gap: 8 }}>
            {DOW.map((n, i) => (
              <div key={n} className="row" style={{ gap: 8 }}>
                <span style={{ width: 26, fontWeight: 700 }}>{n}</span>
                <select name={`p${i + 1}`} defaultValue={plan[i + 1] ?? ""} style={{ flex: "0 0 110px" }}>
                  <option value="">-</option><option value="gym">Zal</option><option value="home">Uy</option><option value="rest">Dam</option>
                </select>
                <input name={`t${i + 1}`} defaultValue={titles[i + 1] ?? ""} placeholder="Nima (ko'krak)" />
              </div>
            ))}
            <button className="btn acc sm" style={{ alignSelf: "flex-start" }}>Rejani saqlash</button>
          </form>
          {!hasPlan && <p className="mut" style={{ margin: 0, fontSize: 13 }}>Reja kiritilsa, intizom foizi va o&apos;tkazib yuborilgan kunlar hisoblanadi.</p>}
        </div>
      </div>

      <div className="card stack" style={{ gap: 12 }}>
        <h2>Tana o&apos;lchovlari</h2>
        <div className="grid g4" style={{ gap: 12 }}>
          <div className="tile"><div className="label">Hozirgi vazn</div><div className="num"><b>{last ? `${last.weight_kg} kg` : "-"}</b></div></div>
          <div className="tile"><div className="label">Maqsad</div><div className="num"><b>{target ? `${target} kg` : "-"}</b></div></div>
          <div className="tile"><div className="label">Bo&apos;y</div><div className="num"><b>{h ? `${h} sm` : "-"}</b></div></div>
          <div className="tile"><div className="label">Tana massasi indeksi</div><div className="num"><b>{bmi ?? "-"}</b></div></div>
        </div>
        {last && target > 0 && <div className="mut">Maqsadgacha: <b className="num">{Math.abs(Math.round((last.weight_kg - target) * 10) / 10)} kg</b> {last.weight_kg > target ? "ozish kerak" : last.weight_kg < target ? "olish kerak" : ""}</div>}
        <Chart points={metrics.map((m) => ({ d: m.measured_on, w: m.weight_kg }))} />
        <MetricForm height={h ?? 0} target={target} />
        {metrics.length > 0 && (
          <table><tbody>
            {[...metrics].reverse().slice(0, 5).map((m) => (
              <tr key={m.id}><td>{dateLabel(m.measured_on)}</td><td className="num">{m.weight_kg} kg</td><td className="r"><form action={metricDeleteAction}><input type="hidden" name="id" value={m.id} /><button className="btn ghost sm">O&apos;chirish</button></form></td></tr>
            ))}
          </tbody></table>
        )}
        <p className="mut" style={{ margin: 0, fontSize: 13 }}>Soat yoki sport ilovasidan ma&apos;lumot olish hozircha ulanmagan.</p>
      </div>
    </div>
  );
}
