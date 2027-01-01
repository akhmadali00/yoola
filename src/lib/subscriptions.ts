// Toshkent = UTC+5 (yozgi vaqt yo'q). Testlar to'g'ridan-to'g'ri ishga tushirilishi uchun bu fayl boshqa modullarga bog'lanmaydi.
const OFFSET_MS = 5 * 3600 * 1000;
const toLocal = (d: Date) => new Date(d.getTime() + OFFSET_MS);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

/** Berilgan oy uchun to'lov kuni: 31-kun 30 kunlik oyda oxirgi kunga tushadi. */
export function dueDayIn(year: number, monthIndex: number, day: number): number {
  const last = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return Math.min(day, last);
}

/** Bugundan boshlab keyingi to'lov sanasi (bugun ham hisobga olinadi), "YYYY-MM-DD" va necha kun qolgani. */
export function nextDue(day: number, now = new Date()): { date: string; daysLeft: number } {
  const l = toLocal(now);
  const y = l.getUTCFullYear();
  const m = l.getUTCMonth();
  const today = l.getUTCDate();
  let yy = y, mm = m, d = dueDayIn(y, m, day);
  if (d < today) {
    mm = m + 1;
    if (mm > 11) { mm = 0; yy = y + 1; }
    d = dueDayIn(yy, mm, day);
  }
  const target = Date.UTC(yy, mm, d);
  const base = Date.UTC(y, m, today);
  return { date: new Date(target).toISOString().slice(0, 10), daysLeft: Math.round((target - base) / 86400000) };
}

/** Bugun eslatma yuborish kerak bo'lgan obunalar: to'lovga 3, 2, 1 kun qolgan yoki bugun to'lov kuni. */
export const REMIND_OFFSETS = [3, 2, 1, 0] as const;

export function remindersFor<T extends { day_of_month: number }>(subs: T[], now = new Date()): { sub: T; daysLeft: number }[] {
  const out: { sub: T; daysLeft: number }[] = [];
  for (const offset of REMIND_OFFSETS) {
    const t = toLocal(addDays(now, offset));
    const dueDay = (s: T) => dueDayIn(t.getUTCFullYear(), t.getUTCMonth(), s.day_of_month);
    for (const sub of subs) if (dueDay(sub) === t.getUTCDate()) out.push({ sub, daysLeft: offset });
  }
  return out;
}

export function whenText(daysLeft: number): string {
  return daysLeft === 0 ? "bugun" : daysLeft === 1 ? "ertaga" : `${daysLeft} kundan keyin`;
}
