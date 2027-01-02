"use client";
import { useActionState } from "react";
import { postAddAction, projectAddAction, shootAddAction } from "@/app/(app)/ish/actions";

type P = { id: string; name: string }[];
const Msg = ({ s }: { s: { ok: boolean; message?: string } | null }) => (s ? <span className={s.ok ? "ok" : "err"} style={{ flexBasis: "100%" }}>{s.message}</span> : null);

export function ProjectAddForm({ today }: { today: string }) {
  const [s, a, pending] = useActionState(projectAddAction, null);
  return (
    <form action={a} className="stack" style={{ gap: 10 }}>
      <input name="name" placeholder="Mijoz yoki loyiha nomi" required />
      <select name="kind" defaultValue="performance"><option value="performance">Performance</option><option value="brand">Shaxsiy brend</option></select>
      <label><span className="label">Loyiha boshlangan sana</span><input name="start_date" type="date" defaultValue={today} /></label>
      <div className="grid g2" style={{ gap: 8 }}>
        <label><span className="label">Instagram akkaunti</span><input name="ig_handle" placeholder="@hadid.uzb" /></label>
        <label><span className="label">YouTube kanali</span><input name="yt_handle" placeholder="@hadiduzb" /></label>
        <label><span className="label">Boshida obunachilar soni</span><input name="start_followers" inputMode="numeric" placeholder="0" /></label>
        <label><span className="label">Hozirgacha joylangan videolar</span><input name="start_videos" inputMode="numeric" placeholder="0" /></label>
        <label><span className="label">Boshida jami ko&apos;rishlar</span><input name="start_views" inputMode="numeric" placeholder="0" /></label>
        <label><span className="label">Reja: nechta video tayyorlash</span><input name="target_videos" inputMode="numeric" placeholder="masalan 30" /></label>
      </div>
      <div className="row"><button className="btn acc" disabled={pending}>Loyihani qo&apos;shish</button>{s && <span className={s.ok ? "ok" : "err"}>{s.message}</span>}</div>
    </form>
  );
}

export function ShootForm({ projects, today }: { projects: P; today: string }) {
  const [s, a, pending] = useActionState(shootAddAction, null);
  return (
    <form action={a} className="inline">
      <input name="topic" placeholder="Syomka mavzusi" required />
      <input name="date" type="date" defaultValue={today} required />
      <input name="time" type="time" />
      <input name="place" placeholder="Joy" />
      <select name="project" defaultValue=""><option value="">Loyiha</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <button className="btn acc sm" disabled={pending}>Qo&apos;shish</button><Msg s={s} />
    </form>
  );
}

export function PostForm({ projects, today }: { projects: P; today: string }) {
  const [s, a, pending] = useActionState(postAddAction, null);
  return (
    <form action={a} className="inline">
      <input name="title" placeholder="Post nomi" required />
      <input name="channel" placeholder="Kanal" defaultValue="Instagram" />
      <input name="date" type="date" defaultValue={today} />
      <input name="time" type="time" />
      <select name="project" defaultValue=""><option value="">Loyiha</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <button className="btn acc sm" disabled={pending}>Qo&apos;shish</button><Msg s={s} />
    </form>
  );
}
