import { PostForm, ProjectAddForm, ShootForm } from "@/components/WorkForms";
import { getProjectTotals } from "@/lib/finance";
import { fmt } from "@/lib/money";
import { daysSince, newFollowers, progressPct, videosMade, viewsGained } from "@/lib/projectrules";
import { localYmd } from "@/lib/taskrules";
import { shortDate } from "@/lib/tz";
import { POST_STATUS, PROJECT_KINDS, getPosts, getProjectsFull, getShoots, type PostStatus } from "@/lib/work";
import { postDeleteAction, postStatusAction, projectDeleteAction, projectUpdateAction, shootDeleteAction, syncNowAction } from "./actions";

const dateLabel = (ymd: string) => shortDate(new Date(`${ymd}T07:00:00Z`));
const signed = (n: number) => `${n >= 0 ? "+" : "−"}${fmt(Math.abs(n))}`;

export default async function Ish() {
  const today = localYmd(new Date());
  const [projects, totals, shoots, posts] = await Promise.all([getProjectsFull(), getProjectTotals(), getShoots(today), getPosts(today)]);
  const totalOf = new Map(totals.map((t) => [t.id, t]));
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const sum = (f: (p: (typeof projects)[number]) => number) => projects.reduce((a, p) => a + f(p), 0);
  const list = projects.map((p) => ({ id: p.id, name: p.name }));
  const num = (name: string, label: string, v: number | string) => <label><span className="label">{label}</span><input name={name} inputMode="numeric" defaultValue={v} /></label>;

  return (
    <div className="stack">
      <div className="row between"><h1>Ish</h1>
        <form action={syncNowAction}><button className="btn ghost sm">Hozir yangilash</button></form>
      </div>
      <div className="grid g4">
        <div className="card hero"><div className="label mut">Loyihalar</div><div className="big num">{projects.length}</div></div>
        <div className="card"><div className="label">Yangi obunachilar</div><div className="big num" style={{ fontSize: 28 }}>{signed(sum((p) => newFollowers(p)))}</div></div>
        <div className="card"><div className="label">Tayyor videolar</div><div className="big num" style={{ fontSize: 28 }}>{fmt(sum((p) => videosMade(p)))}</div></div>
        <div className="card"><div className="label">Yangi ko&apos;rishlar</div><div className="big num" style={{ fontSize: 28 }}>{fmt(sum((p) => viewsGained(p)))}</div></div>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        {projects.map((p) => {
          const t = totalOf.get(p.id);
          const profit = (t?.income ?? 0) - (t?.expense ?? 0);
          const pct = progressPct(p);
          const days = daysSince(p.start_date, today);
          return (
            <div key={p.id} className="card stack" style={{ gap: 12 }}>
              <div className="row between"><h2>{p.name}</h2><span className="chip soft">{PROJECT_KINDS[p.kind as keyof typeof PROJECT_KINDS] ?? p.kind}</span></div>
              <div className="mut" style={{ fontSize: 13 }}>
                {[p.start_date ? `Boshlangan: ${dateLabel(p.start_date)}${days !== null ? ` (${days} kun)` : ""}` : "Boshlanish sanasi kiritilmagan", p.ig_handle && `Instagram @${p.ig_handle}`, p.yt_handle && `YouTube @${p.yt_handle}`].filter(Boolean).join(" · ")}
              </div>
              <div>
                <div className="row between"><span className="label">{p.target_videos > 0 ? `Progress: ${videosMade(p)} / ${p.target_videos} video` : "Ish jarayoni"}</span><b className="num">{pct}%</b></div>
                <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${pct}%` }} /></div>
              </div>
              <div className="grid g3" style={{ gap: 8 }}>
                <div className="tile"><div className="label">Yangi obunachi</div><b className="num">{signed(newFollowers(p))}</b><div className="mut" style={{ fontSize: 12 }}>jami {fmt(p.followers)}</div></div>
                <div className="tile"><div className="label">Videolar</div><b className="num">{fmt(videosMade(p))}</b><div className="mut" style={{ fontSize: 12 }}>jami {fmt(p.videos)}</div></div>
                <div className="tile"><div className="label">Ko&apos;rishlar</div><b className="num">{fmt(viewsGained(p))}</b><div className="mut" style={{ fontSize: 12 }}>jami {fmt(p.views)}</div></div>
              </div>
              <div className="tile row between"><span className="label">Shu oy foyda</span><b className={`num ${profit >= 0 ? "in" : "err"}`}>{profit >= 0 ? "+" : "−"}{fmt(Math.abs(profit))}</b></div>
              {(p.ig_handle || p.yt_handle) && (
                <div className="mut" style={{ fontSize: 12 }}>
                  {p.synced_at ? `Oxirgi yangilanish: ${dateLabel(localYmd(new Date(p.synced_at)))}. ` : "Hali avtomatik yangilanmagan. "}{p.sync_note}
                </div>
              )}
              {p.ads_note && <div className="mut" style={{ fontSize: 13 }}>Reklama: {p.ads_note}</div>}
              <details>
                <summary className="btn ghost sm" style={{ display: "inline-block", listStyle: "none" }}>Tahrirlash</summary>
                <form action={projectUpdateAction} className="stack" style={{ gap: 8, marginTop: 10 }}>
                  <input type="hidden" name="id" value={p.id} />
                  <div className="grid g2" style={{ gap: 8 }}>
                    <label><span className="label">Boshlangan sana</span><input name="start_date" type="date" defaultValue={p.start_date ?? ""} /></label>
                    {num("target_videos", "Reja: videolar soni", p.target_videos)}
                    <label><span className="label">Instagram akkaunti</span><input name="ig_handle" defaultValue={p.ig_handle} placeholder="@akkaunt" /></label>
                    <label><span className="label">YouTube kanali</span><input name="yt_handle" defaultValue={p.yt_handle} placeholder="@kanal" /></label>
                    {num("start_followers", "Boshida obunachi", p.start_followers)}
                    {num("start_videos", "Boshida videolar", p.start_videos)}
                    {num("start_views", "Boshida ko'rishlar", p.start_views)}
                    {num("work_pct", "Qo'lda progress % (reja yo'q bo'lsa)", p.work_pct)}
                    {num("followers", "Hozirgi obunachi", p.followers)}
                    {num("videos", "Hozirgi videolar", p.videos)}
                    {num("views", "Hozirgi ko'rishlar", p.views)}
                    {num("reserve", "Zaxira kontent", p.reserve)}
                  </div>
                  <input name="ads_note" defaultValue={p.ads_note} placeholder="Reklama izohi" />
                  <div className="mut" style={{ fontSize: 12 }}>Akkaunt nomi kiritilsa va kalitlar ulangan bo&apos;lsa, &quot;hozirgi&quot; qiymatlar har kuni o&apos;zi yangilanadi.</div>
                  <button className="btn acc sm" style={{ alignSelf: "flex-start" }}>Saqlash</button>
                </form>
                <form action={projectDeleteAction} style={{ marginTop: 8 }}><input type="hidden" name="id" value={p.id} /><button className="btn ghost sm">Loyihani o&apos;chirish</button></form>
              </details>
            </div>
          );
        })}
        <div className="card"><h2 style={{ marginBottom: 12 }}>Yangi loyiha</h2><ProjectAddForm today={today} /></div>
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
