// O'zbekiston (Toshkent) vaqti: UTC+5, yozgi vaqtga o'tmaydi.
const OFFSET_MS = 5 * 3600 * 1000;

/** Sanani "Toshkent devor soati" sifatida qaytaradi (getUTC* metodlari bilan o'qing). */
export function toLocal(d: Date): Date {
  return new Date(d.getTime() + OFFSET_MS);
}

export function startOfLocalDay(d: Date): Date {
  const l = toLocal(d);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()) - OFFSET_MS);
}

export function startOfLocalMonth(d: Date): Date {
  const l = toLocal(d);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), 1) - OFFSET_MS);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86400000);
}

export function addMonths(d: Date, n: number): Date {
  const l = toLocal(d);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + n, 1) - OFFSET_MS);
}

/** "2027-01-01" ko'rinishida (Toshkent sanasi) */
export function ymd(d: Date): string {
  return toLocal(d).toISOString().slice(0, 10);
}

/** Toshkent sanasi "YYYY-MM-DD" dan UTC Date (kun boshi) */
export function dayStartFromYmd(s: string): Date {
  const [y, m, dd] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd) - OFFSET_MS);
}

/** Haftaning dushanbasi (Toshkent) */
export function startOfLocalWeek(d: Date): Date {
  const day = startOfLocalDay(d);
  const dow = (toLocal(day).getUTCDay() + 6) % 7; // 0 = dushanba
  return addDays(day, -dow);
}

export function hhmm(d: Date): string {
  return toLocal(d).toISOString().slice(11, 16);
}

const MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
export function shortDate(d: Date): string {
  const l = toLocal(d);
  return `${l.getUTCDate()}-${MONTHS[l.getUTCMonth()]}`;
}
export function monthShort(d: Date): string {
  return MONTHS[toLocal(d).getUTCMonth()];
}
