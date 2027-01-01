"use client";
import Script from "next/script";
import { useState } from "react";

declare global { interface Window { Telegram?: { WebApp?: { initData: string; ready: () => void; expand: () => void } } } }

export default function Mini() {
  const [msg, setMsg] = useState("Yoola ochilmoqda...");

  async function enter() {
    const wa = window.Telegram?.WebApp;
    if (!wa?.initData) return setMsg("Bu sahifa faqat Telegram ichida ochiladi.");
    wa.ready(); wa.expand();
    const r = await fetch("/api/auth/telegram", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ initData: wa.initData }) });
    if (r.ok) { const j = (await r.json()) as { needsOwner?: boolean }; location.href = j.needsOwner ? "/parol" : "/"; }
    else setMsg("Ruxsat yo'q.");
  }

  return (
    <div className="center">
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" onReady={() => { void enter(); }} />
      <div className="card login" style={{ textAlign: "center" }}>
        <img className="mascot" src="/yoola-round.png" alt="Yoola" />
        <p className="mut">{msg}</p>
      </div>
    </div>
  );
}
