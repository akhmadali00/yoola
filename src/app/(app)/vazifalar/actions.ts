"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { addTask, deleteTask, setTaskDone } from "@/lib/tasks";
import { localYmd } from "@/lib/taskrules";
import type { ActionResult } from "../moliya/actions";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

export async function taskAddAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const title = String(fd.get("title") ?? "").trim();
  if (!title) return { ok: false, message: "Nomini kiriting" };
  const kind = String(fd.get("kind"));
  const date = String(fd.get("date") ?? "");
  const time = String(fd.get("time") ?? "");
  if (time && !HHMM.test(time)) return { ok: false, message: "Vaqt noto'g'ri (masalan 14:30)" };
  // Vaqt kiritilmagan bo'lsa eslatma yo'q (formada standart belgilangan, xato emas)
  const reminders = time ? fd.getAll("rem").map(Number).filter((m) => [1440, 120, 60, 30, 10].includes(m)) : [];
  const repeat = String(fd.get("repeat"));
  await addTask({
    title,
    kind: kind === "meeting" || kind === "visit" ? kind : "task",
    place: String(fd.get("place") ?? "") || null,
    due_date: YMD.test(date) ? date : localYmd(new Date()),
    due_time: time || null,
    repeat: repeat === "daily" || repeat === "every_other_day" ? repeat : "once",
    category: "Shaxsiy",
    reminders,
  });
  revalidatePath("/vazifalar");
  revalidatePath("/");
  return { ok: true, message: "Qo'shildi" };
}

export async function taskToggleAction(fd: FormData): Promise<void> {
  await requireSession();
  await setTaskDone(String(fd.get("id")), String(fd.get("done")) === "1", String(fd.get("date")) || undefined);
  revalidatePath("/vazifalar");
  revalidatePath("/");
}

export async function taskDeleteAction(fd: FormData): Promise<void> {
  await requireSession();
  await deleteTask(String(fd.get("id")));
  revalidatePath("/vazifalar");
  revalidatePath("/");
}
