"use client";
import { useState, useTransition } from "react";
import { confirmAction, parseAction } from "@/app/(app)/moliya/actions";
import { ACCOUNT_LABEL, KIND_LABEL, type Account, type ParsedEntry } from "@/lib/types";
import { fmtSom } from "@/lib/money";

export function QuickEntry() {
  const [text, setText] = useState("");
  const [entries, setEntries] = useState<ParsedEntry[] | null>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [pending, start] = useTransition();

  const understand = () => start(async () => {
    setMsg(null);
    const r = await parseAction(text);
    if (r.error) return setMsg({ t: r.error, bad: true });
    if (!r.entries.length) return setMsg({ t: "Pul bilan bog'liq yozuv topilmadi. Masalan: \"taksiga 25 ming\".", bad: true });
    setEntries(r.entries.map((e) => ({ ...e, account: e.account === "cash" ? "cash" : "card" })));
  });

  const confirm = () => start(async () => {
    const r = await confirmAction(entries ?? []);
    setEntries(null);
    setText("");
    setMsg({ t: r.message ?? "Saqlandi" });
  });

  return (
    <div className="card">
      <h2>Tez kiritish</h2>
      <p className="mut">Oddiy gap bilan yozing: &quot;IMZO&apos;dan 3 mln tushdi&quot;, &quot;taksiga 25 ming&quot;.</p>
      <div className="row" style={{ marginTop: 12 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Masalan: tushlikka 45 ming" onKeyDown={(e) => e.key === "Enter" && text.trim() && !pending && understand()} />
        <button className="btn" onClick={understand} disabled={pending || !text.trim()}>Tushunish</button>
      </div>
      {entries && (
        <div className="stack" style={{ marginTop: 14 }}>
          {entries.map((e, i) => (
            <div className="tile row between" key={i}>
              <div>
                <span className="chip">Tushundim: {KIND_LABEL[e.kind]}{e.existingDebt ? " (eski qarz)" : ""}</span>{" "}
                <b className="num">{fmtSom(e.amount)}</b>
                {e.existingDebt ? <div className="mut" style={{ margin: "6px 0" }}>Balansga ta&apos;sir qilmaydi</div> : <div className="row" style={{ gap: 6, margin: "6px 0" }}>
                  {(["card", "cash"] as Account[]).map((a) => (
                    <button key={a} type="button" className={`chip ${e.account === a ? "" : "soft"}`} style={{ border: 0, cursor: "pointer" }}
                      onClick={() => setEntries((cur) => (cur ?? []).map((x, j) => (j === i ? { ...x, account: a } : x)))}>{ACCOUNT_LABEL[a]}</button>
                  ))}
                </div>}
                <div className="mut">{[e.category, e.project && `Loyiha: ${e.project}`, e.party, e.due && `muddat ${e.due}`, e.note].filter(Boolean).join(" · ")}</div>
              </div>
            </div>
          ))}
          <div className="row">
            <button className="btn acc" onClick={confirm} disabled={pending}>Tasdiqlash</button>
            <button className="btn ghost" onClick={() => setEntries(null)} disabled={pending}>Bekor qilish</button>
          </div>
        </div>
      )}
      {msg && <p className={msg.bad ? "err" : "ok"}>{msg.t}</p>}
    </div>
  );
}
