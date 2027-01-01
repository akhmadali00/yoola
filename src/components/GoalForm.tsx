"use client";
import { useActionState } from "react";
import { goalAddAction } from "@/app/(app)/maqsadlar/actions";
import { GOAL_CATEGORIES } from "@/lib/goals-const";

export function GoalForm() {
  const [state, action, pending] = useActionState(goalAddAction, null);
  return (
    <form action={action} className="stack" style={{ gap: 10 }}>
      <input name="title" placeholder="Maqsad (mashina sotib olish)" required />
      <select name="category" defaultValue="Shaxsiy">{GOAL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      <input name="budget" placeholder="Byudjet so'mda (ixtiyoriy, 50 mln)" />
      <div className="row"><input name="due" type="number" min={1} placeholder="Muddat" /><select name="unit" defaultValue="month"><option value="month">Oy</option><option value="year">Yil</option></select></div>
      <div className="row"><button className="btn acc" disabled={pending}>Qo&apos;shish</button>{state && <span className={state.ok ? "ok" : "err"}>{state.message}</span>}</div>
    </form>
  );
}
