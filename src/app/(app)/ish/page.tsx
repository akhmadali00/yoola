import { PostForm, ProjectAddForm, ShootForm } from "@/components/WorkForms";
import { getProjectTotals } from "@/lib/finance";
import { fmt } from "@/lib/money";
import { localYmd } from "@/lib/taskrules";
import { shortDate } from "@/lib/tz";
import { POST_STATUS, PROJECT_KINDS, getPosts, getProjectsFull, getShoots, type PostStatus } from "@/lib/work";
import { postDeleteAction, postStatusAction, projectUpdateAction, shootDeleteAction } from "./actions";

const dateLabel = (ymd: string) => shortDate(new Date(`${ymd}T07:00:00Z`));

export default async function Ish() {
  const today = localYmd(new Date());
  const [projects, totals, shoots, posts] = await Promise.all([getProjectsFull(), getProjectTotals(), getShoots(today), getPosts(today)]);
  const totalOf = new Map(totals.map((t) => [t.id, t]));
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const sum = (f: (p: (typeof projects)[number]) => number) => projects.reduce((a, p) => a + f(p), 0);
  const list = projects.map((p) => ({ id: p.id, name: p.name }));

  return (
    <div className="stack">
      <h1>Ish</h1>
      <div className="grid g4">
        <div className="card hero"><div className="label mut">Loyihalar</div><div className="big num">{projects.length}</div></div>
        <div className="card"><div className="label">Yangi obunachilar</div><div className="big num" style={{ fontSize: 28 }}>{fmt(sum((p) => p.new_followers))}</div></div>
        <div className="card"><div className="label">Videolar</div><div className="big num" style={{ fontSize: 28 }}>{fmt(sum((p) => p.videos))}</div></div>
        <div className="card"><div className="label">Ko&apos;rishlar</div><div className="big num" style={{ fontSize: 28 }}>{fmt(sum((p) => p.views))}</div></div>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        {projects.map((p) => {
          const t = totalOf.get(p.id);
          const profit = (t?.income ?? 0) - (t?.expense ?? 0);
          return (
            <div key={p.id} className="card stack" style={{ gap: 12 }}>
              <div className="row between"><h2>{p.name}</h2><span className="chip soft">{PROJECT_KINDS[p.kind as keyof typeof PROJECT_KINDS] ?? p.kind}</span></div>
              <div><div className="row between"><span className="label">Ish jarayoni</span><b className="num">{p.work_pct}%</b></div><div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${p.work_pct}%` }} /></div></div>
              <div className="tile row between"><span className="label">Shu oy foyda</span><b className={`num ${profit >= 0 ? "in" : "err"}`}>{profit >= 0 ? "+" : "−"}{fmt(Math.abs(profit))}</b></div>
              <form action={projectUpdateAction} className="stack" style={{ gap: 8 }}>
                <input type="hidden" name="id" value={p.id} />
                <input name="platforms" defaultValue={p.platforms} placeholder="Platformalar" />
                <div className="grid g3" style={{ gap: 8 }}>
                  <label><span className="label">Jarayon %</span><input name="work_pct" type="number" min={0} max={100} defaultValue={p.work_pct} /></label>
                  <label><span className="label">Yangi obunachi</span><input name="new_followers" inputMode="numeric" defaultValue={p.new_followers} /></label>
                  <label><span className="label">Videolar</span><input name="videos" inputMode="numeric" defaultValue={p.videos} /></label>
                  <label><span className="label">Ko&apos;rishlar</span><input name="views" inputMode="numeric" defaultValue={p.views} /></label>
                  <label><span className="label">Zaxira kontent</span><input name="reserve" inputMode="numeric" defaultValue={p.reserve} /></label>
                </div>
                <input name="ads_note" defaultValue={p.ads_note} placeholder="Reklama izohi" />
                <button className="btn ghost sm" style={{ alignSelf: "flex-start" }}>Saqlash</button>
              </form>
            </div>
          );
        })}
        <div className="card"><h2 style={{ marginBottom: 12 }}>Yangi loyiha</h2><ProjectAddForm /></div>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ gap: 12 }}>
          <h2>Syomkalar</h2>
          <ShootForm projects={list} today={today} />
          <table><tbody>
            {shoots.length === 0 && <tr><td className="mut">Rejalashtirilgan syomka yo&apos;q</td></tr>}
            {shoots.map((s) => (
              <tr key={s.id}><td>{dateLabel(s.shoot_date)}{s.shoot_time ? `, ${s.shoot_time}` : ""}</td><td>{s.topic}<div className="mut" style={{ fontSize: 12 }}>{[s.place, s.project_id ? names.get(s.project_id) : ""].filter(Boolean).join(" · ")}</div></td>
                <td className="r"><form action={shootDeleteAction}><input type="hidden" name="id" value={s.id} /><button className="btn ghost sm">O&apos;chirish</button></form></td></tr>
            ))}
          </tbody></table>
          <p className="mut" style={{ margin: 0, fontSize: 13 }}>Vaqti kiritilgan syomka haqida 1 kun va 1 soat oldin Telegramga eslatma keladi.</p>
        </div>
        <div className="card stack" style={{ gap: 12 }}>
          <h2>Post navbati</h2>
          <PostForm projects={list} today={today} />
          <div className="stack" style={{ gap: 8 }}>
            {posts.length === 0 && <p className="mut">Navbat bo&apos;sh</p>}
            {posts.map((p) => (
              <div key={p.id} className="tile stack" style={{ gap: 6 }}>
                <div className="row between"><b>{p.title}</b><span className="chip soft" style={{ background: "var(--card)" }}>{POST_STATUS[p.status]}</span></div>
                <div className="mut" style={{ fontSize: 13 }}>{[p.channel, `${dateLabel(p.post_date)}${p.post_time ? `, ${p.post_time}` : ""}`, p.project_id ? names.get(p.project_id) : ""].filter(Boolean).join(" · ")}</div>
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <form action={postStatusAction} className="row" style={{ gap: 8 }}>
                    <input type="hidden" name="id" value={p.id} />
                    <select name="status" defaultValue={p.status} style={{ width: "auto" }}>{(Object.keys(POST_STATUS) as PostStatus[]).map((k) => <option key={k} value={k}>{POST_STATUS[k]}</option>)}</select>
                    <button className="btn ghost sm">Holatni saqlash</button>
                  </form>
                  <form action={postDeleteAction}><input type="hidden" name="id" value={p.id} /><button className="btn ghost sm">O&apos;chirish</button></form>
                </div>
              </div>
            ))}
          </div>
          <p className="mut" style={{ margin: 0, fontSize: 13 }}>Postlar o&apos;zi joylanmaydi: Instagram bunga ruxsat bermaydi. Vaqti kiritilgan post haqida 2 soat va 1 soat oldin Telegramga eslatma keladi.</p>
        </div>
      </div>
    </div>
  );
}
