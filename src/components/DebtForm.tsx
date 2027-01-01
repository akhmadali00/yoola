"use client";
import { useActionState, useState } from "react";
import { debtAction } from "@/app/(app)/moliya/actions";

export function DebtForm({ dir }: { dir: "borrowed" | "lent" }) {
  const [state, action, pending] = useActionState(debtAction, null);
  const [kind, setKind] = useState("new");
  return (
    <form action={action} className="inline" style={{ marginTop: 12 }}>
      <input type="hidden" name="dir" value={dir} />
      <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Qarz turi">
        <option value="new">{dir === "borrowed" ? "Yangi qarz (pul kirdi, balans oshadi)" : "Yangi qarz (pul chiqdi, balans kamayadi)"}</option>
        <option value="existing">Eski qarz (balansga ta&apos;sir qilmaydi)</option>
      </select>
      {kind === "new" && (
        <select name="account" defaultValue="card" aria-label="Hisob">
          <option value="card">Karta</option>
          <option value="cash">Naqd</option>
        </select>
      )}
      <input name="party" placeholder={dir === "borrowed" ? "Kimdan oldim" : "Kimga berdim"} required />
      <input name="amount" placeholder="Summa (2 mln)" required />
      <input name="due" type="date" aria-label="Muddat" />
      <button className="btn acc" disabled={pending}>Qo&apos;shish</button>
      {state && <span className={state.ok ? "ok" : "err"}>{state.message}</span>}
    </form>
  );
}
