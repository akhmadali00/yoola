"use client";
import { useActionState } from "react";
import { metricAddAction, workoutAddAction } from "@/app/(app)/sport/actions";

export function WorkoutForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(workoutAddAction, null);
  return (
    <form action={action} className="inline">
      <select name="place" defaultValue="gym"><option value="gym">Zalda</option><option value="home">Uyda</option></select>
      <input name="title" placeholder="Nima qildingiz (ko'krak mashqi)" />
      <input name="minutes" inputMode="numeric" placeholder="Daqiqa" />
      <input name="date" type="date" defaultValue={today} max={today} />
      <button className="btn acc sm" disabled={pending}>Qo&apos;shish</button>
      {state && <span className={state.ok ? "ok" : "err"} style={{ flexBasis: "100%" }}>{state.message}</span>}
    </form>
  );
}

export function MetricForm({ height, target }: { height: number; target: number }) {
  const [state, action, pending] = useActionState(metricAddAction, null);
  return (
    <form action={action} className="inline">
      <input name="weight" inputMode="decimal" placeholder="Hozirgi vazn, kg" required />
      <input name="height" inputMode="numeric" placeholder="Bo'y, sm" defaultValue={height || ""} />
      <input name="target" inputMode="decimal" placeholder="Maqsad vazn, kg" defaultValue={target || ""} />
      <button className="btn acc sm" disabled={pending}>Saqlash</button>
      {state && <span className={state.ok ? "ok" : "err"} style={{ flexBasis: "100%" }}>{state.message}</span>}
    </form>
  );
}
