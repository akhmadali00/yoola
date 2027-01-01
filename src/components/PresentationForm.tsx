"use client";
import { useActionState } from "react";
import { presentationAddAction } from "@/app/(app)/taqdimotlar/actions";

export function PresentationForm() {
  const [s, a, pending] = useActionState(presentationAddAction, null);
  return (
    <form action={a} className="stack" style={{ gap: 10 }}>
      <input name="title" placeholder="Taqdimot nomi" required />
      <input name="project" placeholder="Loyiha yoki mijoz (ixtiyoriy)" />
      <input name="url" placeholder="Havola (https://...)" />
      <div className="row"><input name="slides" type="number" min={0} placeholder="Slaydlar soni" /><select name="access" defaultValue="only_me"><option value="only_me">Faqat men</option><option value="link_password">Havola + parol</option><option value="public">Havola orqali ochiq</option></select></div>
      <div className="row"><button className="btn acc" disabled={pending}>Qo&apos;shish</button>{s && <span className={s.ok ? "ok" : "err"}>{s.message}</span>}</div>
    </form>
  );
}
