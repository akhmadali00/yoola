"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Bugun" },
  { href: "/moliya", label: "Moliya" },
  { href: "/sport", label: "Sport" },
  { href: "/maqsadlar", label: "Maqsadlar" },
  { href: "/ish", label: "Ish" },
  { href: "/vazifalar", label: "Vazifalar" },
  { href: "/taqdimotlar", label: "Taqdimotlar" },
];
const TAB = ["/", "/moliya", "/vazifalar", "/maqsadlar", "/sozlamalar"];
const TAB_LABEL: Record<string, string> = { "/": "Bugun", "/moliya": "Moliya", "/vazifalar": "Vazifa", "/maqsadlar": "Maqsad", "/sozlamalar": "Sozlama" };

function active(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function Topbar() {
  const path = usePathname();
  return (
    <header className="topbar">
      <Link href="/" className="brand"><img src="/yoola.jpg" alt="" /> Yoola</Link>
      <nav className="nav">
        {ITEMS.map((i) => <Link key={i.href} href={i.href} className={active(path, i.href) ? "on" : ""}>{i.label}</Link>)}
      </nav>
      <Link href="/sozlamalar" className="avatar" aria-label="Sozlamalar">S</Link>
    </header>
  );
}

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar">
      {TAB.map((h) => <Link key={h} href={h} className={active(path, h) ? "on" : ""}>{TAB_LABEL[h]}</Link>)}
    </nav>
  );
}
