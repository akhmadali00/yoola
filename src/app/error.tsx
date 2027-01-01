"use client";
import { useEffect } from "react";

// Yangi versiya chiqqanda ochiq turgan eski sahifa xato beradi. Bir marta o'zi yangilanadi, aks holda tugma ko'rsatiladi.
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    try {
      const last = Number(sessionStorage.getItem("yoola_auto_reload") ?? 0);
      if (Date.now() - last > 60_000) {
        sessionStorage.setItem("yoola_auto_reload", String(Date.now()));
        location.reload();
      }
    } catch {
      /* sessionStorage yo'q bo'lsa, tugma bor */
    }
  }, []);
  return (
    <div className="shell">
      <div className="card" style={{ maxWidth: 520, margin: "80px auto" }}>
        <h2>Sahifani yangilash kerak</h2>
        <p className="mut" style={{ margin: "8px 0 14px" }}>Yangi versiya chiqqan yoki vaqtinchalik xato bo&apos;ldi. Sahifani yangilang, ma&apos;lumotlaringiz saqlangan.</p>
        <div className="row">
          <button className="btn acc" onClick={() => location.reload()}>Yangilash</button>
          <button className="btn ghost" onClick={() => reset()}>Qayta urinish</button>
        </div>
      </div>
    </div>
  );
}
