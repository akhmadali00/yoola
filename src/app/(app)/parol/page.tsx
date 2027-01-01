import { CredentialsForm } from "@/components/CredentialsForm";
import { db, must } from "@/lib/db";

export default async function Parol() {
  const owner = must(await db().from("owner").select("login").limit(1).maybeSingle()) as { login: string } | null;
  return (
    <div className="stack" style={{ maxWidth: 520 }}>
      <h1>{owner ? "Parolni almashtirish" : "Login va parol belgilash"}</h1>
      <div className="card">
        <p className="mut">{owner ? `Hozirgi login: ${owner.login}. ` : ""}Bu login va parol saytga brauzerdan kirish uchun kerak. Parolni hech kimga bermang.</p>
        <CredentialsForm defaultLogin={owner?.login ?? ""} />
      </div>
    </div>
  );
}
