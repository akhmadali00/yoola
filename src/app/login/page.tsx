"use client";
import { useEffect, useRef, useState } from "react";

type Step = "form" | "wait" | "denied" | "expired";

export default function Login() {
  const [step, setStep] = useState<Step>("form");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  function poll(id: string) {
    timer.current = setInterval(async () => {
      const r = await fetch(`/api/auth/challenge/${id}`);
      const j = (await r.json()) as { status: string };
      if (j.status === "ok") { clearInterval(timer.current!); location.href = "/"; }
      else if (j.status === "denied" || j.status === "expired" || j.status === "invalid") { clearInterval(timer.current!); setStep(j.status === "denied" ? "denied" : "expired"); }
    }, 2000);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setBusy(true);
    const fd = new FormData(e.currentTarget);
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ login: fd.get("login"), password: fd.get("password") }) });
    const j = (await r.json()) as { status?: string; id?: string; error?: string };
    setBusy(false);
    if (!r.ok) return setError(j.error ?? "Xatolik");
    if (j.status === "ok") location.href = "/";
    else if (j.status === "pending" && j.id) { setStep("wait"); poll(j.id); }
  }

  return (
    <div className="center">
      <div className="card login">
        <img className="mascot" src="/yoola-round.png" alt="Yoola" />
        <h1 style={{ textAlign: "center" }}>Yoola</h1>
        <p className="mut" style={{ textAlign: "center" }}>Shaxsiy yordamchi</p>
        {step === "form" && (
          <form onSubmit={submit} className="stack" style={{ marginTop: 16 }}>
            <input name="login" placeholder="Login" autoComplete="username" required />
            <input name="password" type="password" placeholder="Parol" autoComplete="current-password" required />
            {error && <div className="err">{error}</div>}
            <button className="btn" disabled={busy}>Kirish</button>
          </form>
        )}
        {step === "wait" && (
          <div className="stack" style={{ marginTop: 16, textAlign: "center" }}>
            <h2>Telegram'da tasdiqlang</h2>
            <p className="mut">Yangi qurilma aniqlandi. Botdagi xabarda &quot;Ha, bu men&quot; tugmasini bosing. Bu 5 daqiqa amal qiladi.</p>
          </div>
        )}
        {(step === "denied" || step === "expired") && (
          <div className="stack" style={{ marginTop: 16, textAlign: "center" }}>
            <p className="err">{step === "denied" ? "Kirish bloklandi." : "Tasdiqlash vaqti tugadi."}</p>
            <button className="btn ghost" onClick={() => setStep("form")}>Qayta urinish</button>
          </div>
        )}
      </div>
    </div>
  );
}
