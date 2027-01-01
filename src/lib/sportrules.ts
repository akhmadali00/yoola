// Sport haftasi va intizom hisobi (sof mantiq).
const addDaysYmd = (ymd: string, n: number): string => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export type Place = "gym" | "home" | "rest";
export type Cell = "gym" | "home" | "missed" | "today" | "future" | "rest" | "none";

/** 1 = dushanba ... 7 = yakshanba */
export function dowOf(ymd: string): number {
  const d = new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0 = yakshanba
  return d === 0 ? 7 : d;
}
export const weekStartOf = (ymd: string): string => addDaysYmd(ymd, -(dowOf(ymd) - 1));

export function cellFor(ymd: string, today: string, plan: Partial<Record<number, Place>>, done: Map<string, "gym" | "home">): Cell {
  const w = done.get(ymd);
  if (w) return w;
  const p = plan[dowOf(ymd)];
  if (p === "rest") return "rest";
  if (ymd > today) return "future";
  if (ymd === today) return "today";
  return p ? "missed" : "none";
}

export const plannedDays = (plan: Partial<Record<number, Place>>): number => Object.values(plan).filter((p) => p && p !== "rest").length;

export interface WeekStat { done: number; planned: number }
export function weekStat(weekStart: string, plan: Partial<Record<number, Place>>, done: Map<string, "gym" | "home">): WeekStat {
  let d = 0;
  for (let i = 0; i < 7; i++) if (done.has(addDaysYmd(weekStart, i))) d++;
  return { done: d, planned: plannedDays(plan) };
}

/** Oxirgi `days` kun ichida rejalashtirilgan mashg'ulotlarning necha foizi bajarilgan (bugun ham hisobga olinadi). */
export function discipline(today: string, days: number, plan: Partial<Record<number, Place>>, done: Map<string, "gym" | "home">): { done: number; planned: number; pct: number | null } {
  let planned = 0;
  let ok = 0;
  for (let i = 0; i < days; i++) {
    const ymd = addDaysYmd(today, -i);
    const p = plan[dowOf(ymd)];
    const did = done.has(ymd);
    if (ymd === today && !did) continue; // bugun hali tugamagan, jazolanmaydi
    if (p && p !== "rest") { planned++; if (did) ok++; }
    else if (did) { planned++; ok++; } // rejadan tashqari mashq ham hisobga olinadi
  }
  return { done: ok, planned, pct: planned ? Math.round((ok / planned) * 100) : null };
}

/** Ketma-ket necha hafta reja to'liq bajarilgan (joriy hafta hisobga olinmaydi). */
export function weekStreak(today: string, plan: Partial<Record<number, Place>>, done: Map<string, "gym" | "home">, maxWeeks = 52): number {
  const planned = plannedDays(plan);
  if (!planned) return 0;
  let streak = 0;
  let ws = addDaysYmd(weekStartOf(today), -7);
  for (let i = 0; i < maxWeeks; i++) {
    if (weekStat(ws, plan, done).done >= planned) streak++;
    else break;
    ws = addDaysYmd(ws, -7);
  }
  return streak;
}
