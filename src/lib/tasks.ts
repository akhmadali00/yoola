import { db, must } from "./db";
import { isDoneOn, localYmd, type Repeat, type TaskLike } from "./taskrules";

export interface Task extends TaskLike { category: string; created_at: string }

const COLS = "id,title,kind,place,due_date,due_time,repeat,category,reminders,done_at,last_done_on,created_at";

export async function getTasks(): Promise<Task[]> {
  const rows = (must(await db().from("tasks").select(COLS).order("due_date").order("due_time", { nullsFirst: false })) ?? []) as Task[];
  return rows.map((r) => ({ ...r, reminders: (r.reminders ?? []).map(Number) }));
}

export interface NewTask {
  title: string;
  kind: "task" | "meeting" | "visit";
  place: string | null;
  due_date: string;
  due_time: string | null;
  repeat: Repeat;
  category: string;
  reminders: number[];
}

export async function addTask(t: NewTask): Promise<string> {
  const r = must(await db().from("tasks").insert({
    title: t.title.trim(),
    kind: t.kind,
    place: t.kind === "task" ? null : t.place?.trim() || null,
    due_date: t.due_date,
    due_time: t.due_time,
    repeat: t.repeat,
    category: t.category,
    reminders: t.due_time ? t.reminders : [],
  }).select("id").single()) as { id: string };
  return r.id;
}

export async function deleteTask(id: string): Promise<void> {
  must(await db().from("tasks").delete().eq("id", id));
}

/** Bajarildi / bajarilmadi. Takroriy vazifada faqat berilgan kun (odatda bugun) belgilanadi. */
export async function setTaskDone(id: string, done: boolean, date = localYmd(new Date())): Promise<void> {
  const t = must(await db().from("tasks").select("repeat,last_done_on").eq("id", id).maybeSingle()) as { repeat: Repeat; last_done_on: string | null } | null;
  if (!t) return;
  if (t.repeat === "once") must(await db().from("tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id));
  else must(await db().from("tasks").update({ last_done_on: done ? date : null }).eq("id", id));
}

export { isDoneOn };
