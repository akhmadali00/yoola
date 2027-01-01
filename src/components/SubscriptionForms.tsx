"use client";
import { useActionState } from "react";
import { subscriptionAddAction, subscriptionUpdateAction } from "@/app/(app)/moliya/actions";

export function SubscriptionAddForm() {
  const [state, action, pending] = useActionState(subscriptionAddAction, null);
  return (
    <form action={action} className="inline" style={{ marginTop: 12 }}>
      <input name="title" placeholder="Nomi (Netflix)" required />
      <input name="amount" placeholder="Summa so'mda (50 ming)" required />
      <input name="day" type="number" min={1} max={31} placeholder="Oyning kuni" required />
      <button className="btn acc sm" disabled={pending}>Qo&apos;shish</button>
      {state && <span className={state.ok ? "ok" : "err"} style={{ flexBasis: "100%" }}>{state.message}</span>}
    </form>
  );
}

export function SubscriptionEditForm({ id, title, amount, day }: { id: string; title: string; amount: number; day: number }) {
  const [state, action, pending] = useActionState(subscriptionUpdateAction, null);
  return (
    <form action={action} className="inline" style={{ marginTop: 8 }}>
      <input type="hidden" name="id" value={id} />
      <input name="title" defaultValue={title} required />
      <input name="amount" defaultValue={String(amount)} required />
      <input name="day" type="number" min={1} max={31} defaultValue={day} required />
      <button className="btn acc sm" disabled={pending}>Saqlash</button>
      {state && <span className={state.ok ? "ok" : "err"} style={{ flexBasis: "100%" }}>{state.message}</span>}
    </form>
  );
}
