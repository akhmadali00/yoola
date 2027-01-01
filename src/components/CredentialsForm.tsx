"use client";
import { useActionState } from "react";
import { setCredentials } from "@/app/(app)/parol/actions";

export function CredentialsForm({ defaultLogin }: { defaultLogin: string }) {
  const [state, action, pending] = useActionState(setCredentials, null);
  return (
    <form action={action} className="stack" style={{ marginTop: 12 }}>
      <input name="login" placeholder="Login" defaultValue={defaultLogin} autoComplete="username" required />
      <input name="password" type="password" placeholder="Yangi parol (kamida 10 belgi)" autoComplete="new-password" required />
      <input name="password2" type="password" placeholder="Parolni takrorlang" autoComplete="new-password" required />
      {state && <div className={state.ok ? "ok" : "err"}>{state.message}</div>}
      <button className="btn" disabled={pending}>Saqlash</button>
    </form>
  );
}
