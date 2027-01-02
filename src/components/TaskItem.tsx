import { taskDeleteAction, taskToggleAction } from "@/app/(app)/vazifalar/actions";
import type { Task } from "@/lib/tasks";
import { minutesLabel } from "@/lib/taskrules";
import { shortDate } from "@/lib/tz";

const KIND = { task: "Vazifa", meeting: "Uchrashuv", visit: "Joyga borish" } as const;
const REPEAT = { once: "", daily: "Har kuni", every_other_day: "Kunora" } as const;

/** Vazifa qatori: belgilash (chizilib qoladi) va o'chirish. Bugun va Vazifalar sahifalarida umumiy. */
export function TaskItem({ t, date, done, compact = false }: { t: Task; date: string; done: boolean; compact?: boolean }) {
  const meta = [
    KIND[t.kind],
    shortDate(new Date(`${date}T07:00:00Z`)) + (t.due_time ? `, ${t.due_time}` : ""),
    t.place,
    REPEAT[t.repeat],
    !compact && t.reminders.length ? `eslatma: ${t.reminders.map(minutesLabel).join(", ")}` : "",
  ].filter(Boolean).join(" · ");
  return (
    <div className="tile row between" style={{ gap: 10 }}>
      <form action={taskToggleAction} className="row" style={{ gap: 12, flex: 1, minWidth: 0 }}>
        <input type="hidden" name="id" value={t.id} />
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="done" value={done ? "0" : "1"} />
        <button className="btn ghost sm task-check" aria-label={done ? "Bajarilmadi deb belgilash" : "Bajarildi deb belgilash"} aria-pressed={done}
          style={{ width: 34, height: 34, padding: 0, borderRadius: "50%", flex: "none", background: done ? "var(--acc)" : "var(--card)", color: "#10210C" }}>{done ? "✓" : ""}</button>
        <div style={{ minWidth: 0, opacity: done ? 0.55 : 1 }} className="task-title">
          <div style={{ fontWeight: 700, textDecoration: done ? "line-through" : "none" }}>{t.title}</div>
          <div className="mut" style={{ fontSize: 13 }}>{meta}</div>
        </div>
      </form>
      <form action={taskDeleteAction}><input type="hidden" name="id" value={t.id} /><button className="btn ghost sm" aria-label="O'chirish">O&apos;chirish</button></form>
    </div>
  );
}
