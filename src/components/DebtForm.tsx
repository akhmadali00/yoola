"use client";
import { useActionState } from "react";
import { debtAction } from "@/app/(app)/moliya/actions";

export function DebtForm({ dir }: { dir: "borrowed" | "lent" }) {
  const [state, action, pending] = useActionState(debtAction, null);
  return (
    <form action={action} className="inline" style={{ marginTop: 12 }}>
      <input type="hidden" name="dir" value={dir} />
      <select name="kind" defaultValue="new" aria-label="Qarz turi">
        <option value="new">{dir === "borrowed" ? "Yangi qarz (pul kirdi, balans oshadi)" : "Yangi qarz (pul chiqdi, balans kamayadi)"}</option>
        <option value="existing">Eski qarz (balansga ta&apos;sir qilmaydi)</option>
      </select>
      <input name="party" placeholder={dir === "borrowed" ? "Kimdan oldim" : "Kimga berdim"} required />
      <input name="amount" placeholder="Summa (2 mln)" required />
      <input name="due" type="date" aria-label="Muddat" />
      <button className="btn acc" disabled={pending}>Qo&apos;shish</button>
      {state && <span className={state.ok ? "ok" : "err"}>{state.message}</span>}
    </form>
  );
}
