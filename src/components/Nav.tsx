"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ThemeToggle } from "./ThemeToggle";

const ITEMS = [
  { href: "/", label: "Bugun" },
  { href: "/moliya", label: "Moliya" },
  { href: "/sport", label: "Sport" },
  { href: "/maqsadlar", label: "Maqsadlar" },
  { href: "/ish", label: "Ish" },
  { href: "/vazifalar", label: "Vazifalar" },
  { href: "/taqdimotlar", label: "Taqdimotlar" },
];

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const TAB: { href: string; label: string; icon: ReactNode }[] = [
  { href: "/", label: "Bugun", icon: svg(<><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></>) },
  { href: "/moliya", label: "Moliya", icon: svg(<><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18" /><path d="M16.5 15h1.5" /></>) },
  { href: "/sport", label: "Sport", icon: svg(<><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" /></>) },
  { href: "/maqsadlar", label: "Maqsadlar", icon: svg(<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>) },
  { href: "/ish", label: "Ish", icon: svg(<><rect x="3" y="7.5" width="18" height="12" rx="2.5" /><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5" /><path d="M3 13h18" /></>) },
  { href: "/vazifalar", label: "Vazifalar", icon: svg(<><rect x="4" y="4" width="16" height="16" rx="3.5" /><path d="m8.5 12.3 2.4 2.4 4.6-5" /></>) },
  { href: "/taqdimotlar", label: "Taqdimotlar", icon: svg(<><rect x="3" y="4.5" width="18" height="12" rx="2" /><path d="M12 16.5V20M8.5 20h7" /></>) },
];

function active(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function Topbar() {
  const path = usePathname();
  return (
    <header className="topbar">
      <Link href="/" className="brand"><img src="/yoola-round.png" alt="" /> Yoola</Link>
      <nav className="nav">
        {ITEMS.map((i) => <Link key={i.href} href={i.href} className={active(path, i.href) ? "on" : ""}>{i.label}</Link>)}
      </nav>
      <ThemeToggle />
      <Link href="/sozlamalar" className="avatar" aria-label="Sozlamalar">S</Link>
    </header>
  );
}

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Bo'limlar">
      {TAB.map((t) => <Link key={t.href} href={t.href} aria-label={t.label} title={t.label} className={active(path, t.href) ? "on" : ""}>{t.icon}</Link>)}
    </nav>
  );
}
