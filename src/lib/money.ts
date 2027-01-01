export function fmt(n: number): string {
  const sign = n < 0 ? "−" : "";
  return sign + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
export function fmtSom(n: number): string {
  return `${fmt(n)} so'm`;
}
/**
 * "2 500 000", "1.145.000", "2,5 mln", "25 ming" kabi matnni so'mdagi songa aylantiradi (zaxira usul).
 * Valyuta belgisi ($, usd, dollar, yevro) bo'lsa null qaytaradi: summa so'mda kiritilishi kerak.
 */
export function parseAmount(input: string): number | null {
  let s = input.toLowerCase().replace(/\s+/g, " ").trim();
  if (/[$€£]|\b(usd|dollar|dollor|dol|eur|euro|yevro)\b/.test(s)) return null;
  s = s.replace(/\d{1,3}(?:[.,]\d{3}){2,}(?!\d)/g, (m) => m.replace(/[.,]/g, "")); // 1.145.000
  s = s.replace(/(\d) (?=\d{3}(?!\d))/g, "$1"); // 1 145 000
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*(mln|million|ming|k)?/);
  if (!m) return null;
  let v = parseFloat(m[1].replace(",", "."));
  if (m[2] === "mln" || m[2] === "million") v *= 1_000_000;
  else if (m[2] === "ming" || m[2] === "k") v *= 1000;
  return Math.round(v);
}

/** Matnda valyuta belgisi borligini aytadi (forma xabari uchun). */
export function hasCurrency(input: string): boolean {
  return /[$€£]|\b(usd|dollar|dollor|dol|eur|euro|yevro)\b/i.test(input);
}
