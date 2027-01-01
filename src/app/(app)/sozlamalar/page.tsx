import { cookies } from "next/headers";
import { db, must } from "@/lib/db";
import { DEVICE_COOKIE, sha256 } from "@/lib/auth";
import { LogoutButton } from "@/components/LogoutButton";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";

async function revoke(fd: FormData) {
  "use server";
  await requireSession();
  await db().from("devices").update({ revoked: true }).eq("id", String(fd.get("id")));
  revalidatePath("/sozlamalar");
}

export default async function Sozlamalar() {
  const devices = (must(await db().from("devices").select("id,label,last_seen,trusted_until,revoked,token_hash").order("last_seen", { ascending: false })) ?? []) as { id: string; label: string; last_seen: string; trusted_until: string; revoked: boolean; token_hash: string }[];
  const mine = (await cookies()).get(DEVICE_COOKIE)?.value;
  const myHash = mine ? sha256(mine) : null;
  return (
    <div className="stack">
      <h1>Sozlamalar</h1>
      <div className="card">
        <h2>Ishonchli qurilmalar</h2>
        <p className="mut">Bu qurilmalarda parol 30 kunda bir marta so&apos;raladi. Yangi qurilma Telegram orqali tasdiqlanadi.</p>
        <table style={{ marginTop: 8 }}>
          <tbody>
            {devices.filter((d) => !d.revoked).map((d) => (
              <tr key={d.id}>
                <td><b>{d.label}</b> {d.token_hash === myHash && <span className="chip">Shu qurilma</span>}</td>
                <td className="mut">{d.last_seen.slice(0, 10)}</td>
                <td className="r"><form action={revoke}><input type="hidden" name="id" value={d.id} /><button className="btn ghost sm">Olib tashlash</button></form></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card row"><a href="/parol" className="btn ghost">Parolni almashtirish</a><LogoutButton /></div>
    </div>
  );
}
