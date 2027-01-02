"use client";
import { useRouter } from "next/navigation";

/** Mobilda tugmalar qatori o'rniga ochiladigan ro'yxat. Tanlov sahifa manzilidagi ?param= ga yoziladi. */
export function FilterSelect({ base, param, value, options }: { base: string; param: string; value: string; options: [string, string][] }) {
  const router = useRouter();
  return (
    <select className="only-mobile" aria-label="Filtr" value={value} onChange={(e) => router.push(e.target.value ? `${base}?${param}=${encodeURIComponent(e.target.value)}` : base)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
