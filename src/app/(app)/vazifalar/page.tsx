import Link from "next/link";
import { TaskForm } from "@/components/TaskForm";
import { getTasks, type Task } from "@/lib/tasks";
import { groupOf, isDoneOn, localYmd, minutesLabel, occursOn, shownDate, type Group } from "@/lib/taskrules";
import { shortDate } from "@/lib/tz";
import { taskDeleteAction, taskToggleAction } from "./actions";

const KIND = { task: "Vazifa", meeting: "Uchrashuv", visit: "Joyga borish" } as const;
const REPEAT = { once: "", daily: "Har kuni", every_other_day: "Kunora" } as const;
const FILTERS = [["", "Hammasi"], ["task", "Vazifalar"], ["meeting", "Uchrashuvlar"], ["visit", "Joylar"], ["repeat", "Takroriy"]] as const;
const GROUP_NAME: Record<Group, string> = { overdue: "Muddati o'tgan", today: "Bugun", tomorrow: "Ertaga", later: "Keyingi kunlar" };

const dateLabel = (ymd: string) => shortDate(new Date(`${ymd}T07:00:00Z`));

export default async function Vazifalar({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = "" } = await searchParams;
  const today = localYmd(new Date());
  const all = await getTasks();
  const matches = (t: Task) => (f === "repeat" ? t.repeat !== "once" : f ? t.kind === f : true);
  const rows = all.filter(matches).map((t) => ({ t, date: shownDate(t, today) }));
  const open = rows.filter(({ t, date }) => !isDoneOn(t, date));
  const done = rows.filter(({ t, date }) => isDoneOn(t, date) && date >= today);
  const byGroup = (["overdue", "today", "tomorrow", "later"] as Group[]).map((g) => ({
    g,
    items: open.filter((r) => groupOf(r.date, today) === g).sort((a, b) => a.date.localeCompare(b.date) || (a.t.due_time ?? "99").localeCompare(b.t.due_time ?? "99")),
  })).filter((x) => x.items.length);
  const todayLeft = all.filter((t) => occursOn(t, today) && !isDoneOn(t, today)).length;
  const kindCount = (k: Task["kind"]) => all.filter((t) => t.kind === k && !isDoneOn(t, shownDate(t, today))).length;

  const item = ({ t, date }: { t: Task; date: string }, isDone = false) => (
    <div key={t.id} className="tile row between" style={{ gap: 10, opacity: isDone ? 0.6 : 1 }}>
      <form action={taskToggleAction} className="row" style={{ gap: 12, flex: 1, minWidth: 0 }}>
        <input type="hidden" name="id" value={t.id} />
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="done" value={isDone ? "0" : "1"} />
        <button className="btn ghost sm" aria-label={isDone ? "Bajarilmadi deb belgilash" : "Bajarildi"} style={{ width: 34, height: 34, padding: 0, borderRadius: "50%", background: isDone ? "var(--acc)" : "var(--card)", color: "#10210C" }}>{isDone ? "✓" : ""}</button>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700, textDecoration: isDone ? "line-through" : "none" }}>{t.title}</div>
          <div className="mut" style={{ fontSize: 13 }}>
            {[KIND[t.kind], dateLabel(date) + (t.due_time ? `, ${t.due_time}` : ""), t.place, REPEAT[t.repeat], t.reminders.length ? `eslatma: ${t.reminders.map(minutesLabel).join(", ")}` : ""].filter(Boolean).join(" · ")}
          </div>
        </div>
      </form>
      <form action={taskDeleteAction}><input type="hidden" name="id" value={t.id} /><button className="btn ghost sm" aria-label="O'chirish">O&apos;chirish</button></form>
    </div>
  );

  return (
    <div className="stack">
      <h1>Vazifalar</h1>
      <div className="grid g3">
        <div className="card hero"><div className="label mut">Ochiq</div><div className="big num">{open.length}</div></div>
        <div className="card"><div className="label">Bugun qoldi</div><div className="big num">{todayLeft}</div></div>
        <div className="card"><div className="label">Turlari</div><div className="num">Vazifa <b>{kindCount("task")}</b> · Uchrashuv <b>{kindCount("meeting")}</b> · Joy <b>{kindCount("visit")}</b></div></div>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ gap: 12 }}>
          <div className="tabs" style={{ alignSelf: "flex-start", flexWrap: "wrap" }}>
            {FILTERS.map(([v, l]) => <Link key={v} href={v ? `/vazifalar?f=${v}` : "/vazifalar"} className={f === v ? "on" : ""}>{l}</Link>)}
          </div>
          {byGroup.length === 0 && <p className="mut">Ochiq vazifa yo&apos;q. Yangisini qo&apos;shing yoki botga yozing.</p>}
          {byGroup.map(({ g, items }) => (
            <div key={g} className="stack" style={{ gap: 8 }}>
              <div className="label" style={{ color: g === "overdue" ? "var(--bad)" : undefined }}>{GROUP_NAME[g]}</div>
              {items.map((r) => item(r))}
            </div>
          ))}
          {done.length > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              <div className="label">Bajarilgan</div>
              {done.map((r) => item(r, true))}
            </div>
          )}
        </div>
        <div className="card"><h2 style={{ marginBottom: 12 }}>Yangi</h2><TaskForm today={today} /></div>
      </div>
    </div>
  );
}
