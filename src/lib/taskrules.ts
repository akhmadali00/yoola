// Vazifa, post va syomka eslatmalari uchun sof mantiq. Boshqa modullarga bog'lanmaydi (testlar uchun).
// Toshkent = UTC+5, yozgi vaqt yo'q: sana "YYYY-MM-DD", soat "HH:MM" matn sifatida saqlanadi.

const OFFSET_MS = 5 * 3600 * 1000;
const DAY_MS = 86400000;

export type Repeat = "once" | "daily" | "every_other_day";

export interface TaskLike {
  id: string;
  title: string;
  kind: "task" | "meeting" | "visit";
  place: string | null;
  due_date: string;
  due_time: string | null;
  repeat: Repeat;
  reminders: number[];
  done_at: string | null;
  last_done_on: string | null;
}

export const localYmd = (d: Date): string => new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);
export const addDaysYmd = (ymd: string, n: number): string => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

/** Toshkent sanasi va soatidan haqiqiy payt (UTC). Soat bo'lmasa null. */
export function instantOf(date: string, time: string | null): Date | null {
  return time ? new Date(Date.parse(`${date}T${time}:00Z`) - OFFSET_MS) : null;
}

export function occursOn(t: Pick<TaskLike, "due_date" | "repeat">, ymd: string): boolean {
  if (ymd < t.due_date) return false;
  if (t.repeat === "once") return ymd === t.due_date;
  const diff = daysBetween(t.due_date, ymd);
  return t.repeat === "daily" ? true : diff % 2 === 0;
}

export function isDoneOn(t: Pick<TaskLike, "repeat" | "done_at" | "last_done_on">, ymd: string): boolean {
  return t.repeat === "once" ? !!t.done_at : t.last_done_on === ymd;
}

/** Ro'yxatda ko'rsatiladigan sana: bir martalik uchun o'z sanasi, takroriy uchun bugun yoki keyingi kelishi. */
export function shownDate(t: Pick<TaskLike, "due_date" | "repeat">, today: string): string {
  if (t.repeat === "once") return t.due_date;
  let d = today < t.due_date ? t.due_date : today;
  for (let i = 0; i < 3; i++) {
    if (occursOn(t, d)) return d;
    d = addDaysYmd(d, 1);
  }
  return d;
}

export type Group = "overdue" | "today" | "tomorrow" | "later";
export function groupOf(date: string, today: string): Group {
  const d = daysBetween(today, date);
  return d < 0 ? "overdue" : d === 0 ? "today" : d === 1 ? "tomorrow" : "later";
}

export const REMINDER_CHOICES = [1440, 120, 60, 30, 10] as const;
export function minutesLabel(m: number): string {
  if (m % 1440 === 0) return `${m / 1440} kun`;
  if (m % 60 === 0) return `${m / 60} soat`;
  return `${m} daqiqa`;
}

/** Eslatma yuborilishi mumkin bo'lgan voqea (vazifa, post yoki syomka) */
export interface EventLike {
  source: "task" | "post" | "shoot";
  id: string;
  title: string;
  label: string; // "Vazifa", "Uchrashuv", "Joyga borish", "Post", "Syomka"
  place: string | null;
  date: string;
  time: string;
  reminders: number[];
}

/** Vazifalarning bugun va yaqin kunlardagi (soati bor, bajarilmagan) kelishlari. */
export function taskEvents(tasks: TaskLike[], now: Date, lookAheadDays = 2): EventLike[] {
  const today = localYmd(now);
  const out: EventLike[] = [];
  const label = { task: "Vazifa", meeting: "Uchrashuv", visit: "Joyga borish" } as const;
  for (const t of tasks) {
    if (!t.due_time || !t.reminders.length) continue;
    for (let i = 0; i <= lookAheadDays; i++) {
      const date = addDaysYmd(today, i);
      if (occursOn(t, date) && !isDoneOn(t, date)) out.push({ source: "task", id: t.id, title: t.title, label: label[t.kind], place: t.place, date, time: t.due_time, reminders: t.reminders });
    }
  }
  return out;
}

export interface DueReminder { key: string; event: EventLike; minutes: number; at: Date }

/** Hozir yuborish kerak bo'lgan eslatmalar: vaqti kelgan, lekin `windowMin` daqiqadan eski emas va hali yuborilmagan. */
export function dueReminders(events: EventLike[], now: Date, sent: Set<string>, windowMin = 15): DueReminder[] {
  const out: DueReminder[] = [];
  for (const e of events) {
    const at = instantOf(e.date, e.time);
    if (!at || at.getTime() <= now.getTime()) continue; // voqea o'tib bo'lgan
    for (const m of e.reminders) {
      const fire = at.getTime() - m * 60000;
      const key = `${e.source}:${e.id}:${e.date}:${m}`;
      if (fire <= now.getTime() && now.getTime() - fire <= windowMin * 60000 && !sent.has(key)) out.push({ key, event: e, minutes: m, at });
    }
  }
  return out;
}
