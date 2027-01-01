import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import bcrypt from "bcryptjs";
import { db, must } from "@/lib/db";
import { CHALLENGE_COOKIE, DEVICE_COOKIE, DEVICE_TRUST_DAYS, SESSION_COOKIE, SESSION_DAYS, clientIp, cookieOptions, deviceLabel, sha256, signSession } from "@/lib/auth";
import { InlineKeyboard } from "grammy";
import { sendToOwner } from "@/lib/telegram";

export const runtime = "nodejs";

const DUMMY_HASH = "$2a$10$CwTycUXWue0Thq9StjUM0uJ8.6qG5o5b8G0uUuXh6gQe0h1sUqk1e";
const MAX_FAILS = 5;

export async function POST(req: Request) {
  const ip = await clientIp();
  const body = (await req.json().catch(() => null)) as { login?: string; password?: string } | null;
  if (!body?.login || !body?.password) return NextResponse.json({ error: "Login va parolni kiriting" }, { status: 400 });

  // Brute-force himoyasi: 15 daqiqada 5 ta xato
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { count } = await db().from("login_attempts").select("id", { count: "exact", head: true }).eq("ip", ip).gte("created_at", since);
  if ((count ?? 0) >= MAX_FAILS) return NextResponse.json({ error: "Juda ko'p urinish. 15 daqiqadan keyin qayta urining." }, { status: 429 });

  const owner = must(await db().from("owner").select("login,password_hash").eq("login", body.login.trim()).maybeSingle()) as { login: string; password_hash: string } | null;
  const ok = await bcrypt.compare(body.password, owner?.password_hash ?? DUMMY_HASH);
  if (!owner) {
    const { count: n } = await db().from("owner").select("id", { count: "exact", head: true });
    if (!n) return NextResponse.json({ error: "Login hali belgilanmagan. Telegram'da botni oching, Yoola tugmasini bosing va login/parol belgilang." }, { status: 409 });
  }
  if (!owner || !ok) {
    await db().from("login_attempts").insert({ ip });
    return NextResponse.json({ error: "Login yoki parol noto'g'ri" }, { status: 401 });
  }

  const jar = await cookies();
  const label = deviceLabel((await headers()).get("user-agent"));

  // Ishonchli qurilmami?
  const deviceToken = jar.get(DEVICE_COOKIE)?.value;
  if (deviceToken) {
    const dev = must(await db().from("devices").select("id,trusted_until,revoked").eq("token_hash", sha256(deviceToken)).maybeSingle()) as { id: string; trusted_until: string; revoked: boolean } | null;
    if (dev && !dev.revoked && new Date(dev.trusted_until) > new Date()) {
      await db().from("devices").update({ last_seen: new Date().toISOString() }).eq("id", dev.id);
      jar.set(SESSION_COOKIE, await signSession(), cookieOptions(SESSION_DAYS));
      sendToOwner(`Yoola'ga kirildi: ${label}`).catch(() => {});
      return NextResponse.json({ status: "ok" });
    }
  }

  // Yangi qurilma: Telegram tasdig'i
  const ch = must(await db().from("login_challenges").insert({ device_label: label, ip }).select("id").single()) as { id: string };
  const kb = new InlineKeyboard().text("Ha, bu men", `lc:yes:${ch.id}`).text("Yo'q, bloklash", `lc:no:${ch.id}`);
  try {
    await sendToOwner(`Yangi qurilmadan kirish so'rovi:\n${label}\nIP: ${ip}\n\nBu siz misiz?`, { reply_markup: kb });
  } catch {
    return NextResponse.json({ error: "Telegram'ga xabar yuborib bo'lmadi. Bot sozlamalarini tekshiring." }, { status: 502 });
  }
  jar.set(CHALLENGE_COOKIE, ch.id, { ...cookieOptions(1), maxAge: 300 });
  return NextResponse.json({ status: "pending", id: ch.id });
}
