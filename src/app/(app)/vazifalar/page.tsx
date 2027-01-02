import Link from "next/link";
import { FilterSelect } from "@/components/FilterSelect";
import { TaskForm } from "@/components/TaskForm";
import { TaskItem } from "@/components/TaskItem";
import { getTasks, type Task } from "@/lib/tasks";
import { groupOf, isDoneOn, localYmd, occursOn, shownDate } from "@/lib/taskrules";

type Group = "overdue" | "today" | "tomorrow" | "later" | "past";
const FILTERS = [["", "Hammasi"], ["task", "Vazifalar"], ["meeting", "Uchrashuvlar"], ["visit", "Joylar"], ["repeat", "Takroriy"]] as const;
const GROUP_NAME: Record<Group, string> = { overdue: "Muddati o'tgan", today: "Bugun", tomorrow: "Ertaga", later: "Keyingi kunlar", past: "Bajarilgan (o'tgan kunlar)" };

export default async function Vazifalar({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = "" } = await searchParams;
  const today = localYmd(new Date());
  const all = await getTasks();
  const matches = (t: Task) => (f === "repeat" ? t.repeat !== "once" : f ? t.kind === f : true);
  // Bajarilgan vazifa joyida qoladi (chizilib), faqat "O'chirish" bilan yo'qoladi
  const rows = all.filter(matches).map((t) => {
    const date = shownDate(t, today);
    const done = isDoneOn(t, date);
    const g = groupOf(date, today);
    return { t, date, done, group: (done && g === "overdue" ? "past" : g) as Group };
  });
  const sortRows = (a: (typeof rows)[number], b: (typeof rows)[number]) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date) || (a.t.due_time ?? "99").localeCompare(b.t.due_time ?? "99");
  const groups = (["overdue", "today", "tomorrow", "later", "past"] as Group[]).map((g) => ({ g, items: rows.filter((r) => r.group === g).sort(sortRows) })).filter((x) => x.items.length);
  const openCount = rows.filter((r) => !r.done).length;
  const todayLeft = all.filter((t) => occursOn(t, today) && !isDoneOn(t, today)).length;
  const kindCount = (k: Task["kind"]) => all.filter((t) => t.kind === k && !isDoneOn(t, shownDate(t, today))).length;

  return (
    <div className="stack">
      <h1>Vazifalar</h1>
      <div className="grid g3">
        <div className="card hero"><div className="label mut">Ochiq</div><div className="big num">{openCount}</div></div>
        <div className="card"><div className="label">Bugun qoldi</div><div className="big num">{todayLeft}</div></div>
        <div className="card"><div className="label">Turlari</div><div className="num">Vazifa <b>{kindCount("task")}</b> · Uchrashuv <b>{kindCount("meeting")}</b> · Joy <b>{kindCount("visit")}</b></div></div>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ gap: 12 }}>
          <div className="tabs only-desktop" style={{ alignSelf: "flex-start", flexWrap: "wrap" }}>
            {FILTERS.map(([v, l]) => <Link key={v} href={v ? `/vazifalar?f=${v}` : "/vazifalar"} className={f === v ? "on" : ""}>{l}</Link>)}
          </div>
          <FilterSelect base="/vazifalar" param="f" value={f} options={FILTERS.map(([v, l]) => [v, l])} />
          {groups.length === 0 && <p className="mut">Vazifa yo&apos;q. Yangisini qo&apos;shing yoki botga yozing.</p>}
          {groups.map(({ g, items }) => (
            <div key={g} className="stack" style={{ gap: 8 }}>
              <div className="label" style={{ color: g === "overdue" ? "var(--bad)" : undefined }}>{GROUP_NAME[g]}</div>
              {items.map((r) => <TaskItem key={r.t.id} t={r.t} date={r.date} done={r.done} />)}
            </div>
          ))}
        </div>
        <div className="card"><h2 style={{ marginBottom: 12 }}>Yangi</h2><TaskForm today={today} /></div>
      </div>
    </div>
  );
}
