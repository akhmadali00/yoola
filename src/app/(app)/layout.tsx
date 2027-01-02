import { Topbar, TabBar } from "@/components/Nav";
import { db } from "@/lib/db";
import { keyProblem } from "@/lib/keycheck";

export const dynamic = "force-dynamic";

function hint(msg: string): string {
  if (msg.startsWith("KALIT: ")) return msg.slice(7);
  if (/topilmadi/i.test(msg) && /SUPABASE/.test(msg)) return "Vercel'da SUPABASE_URL yoki SUPABASE_SERVICE_ROLE_KEY yo'q.";
  if (/invalid api key|jwt|unauthor|apikey/i.test(msg)) return "SUPABASE_SERVICE_ROLE_KEY noto'g'ri. Supabase > Settings > API Keys > Secret keys > default qiymatini, bo'sh joysiz, qayta kiriting.";
  if (/fetch failed|enotfound|invalid url/i.test(msg)) return "SUPABASE_URL noto'g'ri yoki bazaga ulanib bo'lmadi.";
  if (/schema cache|does not exist|relation/i.test(msg)) return "Jadvallar topilmadi. SUPABASE_URL boshqa Supabase loyihasiga ishora qilyapti yoki SQL ishga tushmagan.";
  return "Noma'lum xato.";
}

// Muvaffaqiyatli tekshiruv 60 soniya eslab qolinadi: har sahifa ochilganda bazaga qo'shimcha murojaat qilinmasin
let okUntil = 0;

async function checkDb(): Promise<string | null> {
  if (Date.now() < okUntil) return null;
  const kp = keyProblem(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (kp) return `KALIT: ${kp}`;
  try {
    const { error } = await db().from("owner").select("id", { head: true, count: "exact" });
    if (!error) okUntil = Date.now() + 60_000;
    return error ? error.message : null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const problem = await checkDb();
  return (
    <div className="shell">
      <Topbar />
      {problem ? (
        <div className="card">
          <h2>Bazaga ulanishda muammo</h2>
          <p className="err">{hint(problem)}</p>
          {!problem.startsWith("KALIT: ") && <p className="mut">Texnik matn: {problem}</p>}
        </div>
      ) : (
        children
      )}
      <TabBar />
    </div>
  );
}
