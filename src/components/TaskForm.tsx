"use client";
import { useActionState, useState } from "react";
import { taskAddAction } from "@/app/(app)/vazifalar/actions";

const REM = [[1440, "1 kun"], [120, "2 soat"], [60, "1 soat"], [30, "30 daq"], [10, "10 daq"]] as const;

export function TaskForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(taskAddAction, null);
  const [kind, setKind] = useState("task");
  return (
    <form action={action} className="stack" style={{ gap: 10 }}>
      <div className="tabs" role="radiogroup" style={{ alignSelf: "flex-start" }}>
        {[["task", "Vazifa"], ["meeting", "Uchrashuv"], ["visit", "Joyga borish"]].map(([v, l]) => (
          <a key={v} role="radio" aria-checked={kind === v} className={kind === v ? "on" : ""} onClick={() => setKind(v)} style={{ cursor: "pointer" }}>{l}</a>
        ))}
      </div>
      <input type="hidden" name="kind" value={kind} />
      <input name="title" placeholder={kind === "task" ? "Nima qilish kerak" : kind === "meeting" ? "Kim bilan uchrashuv" : "Qayerga borish kerak"} required />
      <div className="row" style={{ flexWrap: "wrap" }}>
        <input name="date" type="date" defaultValue={today} style={{ flex: "1 1 150px" }} />
        <input name="time" type="time" style={{ flex: "1 1 120px" }} />
        {kind !== "task" && <input name="place" placeholder="Joy" style={{ flex: "2 1 160px" }} />}
      </div>
      <select name="repeat" defaultValue="once">
        <option value="once">Bir martalik</option>
        <option value="daily">Har kuni</option>
        <option value="every_other_day">Kunora</option>
      </select>
      <div>
        <div className="label" style={{ marginBottom: 6 }}>Eslatma (vaqt kiritilsa)</div>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {REM.map(([m, l]) => (
            <label key={m} className="chip soft" style={{ cursor: "pointer", display: "inline-flex", gap: 6, alignItems: "center" }}>
              <input type="checkbox" name="rem" value={m} style={{ width: "auto" }} defaultChecked={m === 60 || m === 10} /> {l} oldin
            </label>
          ))}
        </div>
      </div>
      <div className="row">
        <button className="btn acc" disabled={pending}>Qo&apos;shish</button>
        {state && <span className={state.ok ? "ok" : "err"}>{state.message}</span>}
      </div>
    </form>
  );
}
