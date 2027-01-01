"use client";
import { useActionState } from "react";
import { postAddAction, projectAddAction, shootAddAction } from "@/app/(app)/ish/actions";

type P = { id: string; name: string }[];
const Msg = ({ s }: { s: { ok: boolean; message?: string } | null }) => (s ? <span className={s.ok ? "ok" : "err"} style={{ flexBasis: "100%" }}>{s.message}</span> : null);

export function ProjectAddForm() {
  const [s, a, pending] = useActionState(projectAddAction, null);
  return (
    <form action={a} className="inline">
      <input name="name" placeholder="Mijoz yoki loyiha nomi" required />
      <select name="kind" defaultValue="performance"><option value="performance">Performance</option><option value="brand">Shaxsiy brend</option></select>
      <input name="platforms" placeholder="Platformalar (Instagram, Meta Ads)" />
      <button className="btn acc sm" disabled={pending}>Qo&apos;shish</button><Msg s={s} />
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
