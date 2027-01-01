export function fmt(n: number): string {
  const sign = n < 0 ? "−" : "";
  return sign + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
export function fmtSom(n: number): string {
  return `${fmt(n)} so'm`;
}
/** "2 500 000", "2,5 mln", "25 ming" kabi matnni songa aylantiradi (zaxira usul). */
export function parseAmount(input: string): number | null {
  const s = input.toLowerCase().replace(/\s+/g, " ").trim();
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*(mln|million|ming|k)?/);
  if (!m) return null;
  let v = parseFloat(m[1].replace(",", "."));
  if (m[2] === "mln" || m[2] === "million") v *= 1_000_000;
  else if (m[2] === "ming" || m[2] === "k") v *= 1000;
  return Math.round(v);
}
