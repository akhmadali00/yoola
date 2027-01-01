import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db, must } from "@/lib/db";
import { CHALLENGE_COOKIE, DEVICE_COOKIE, DEVICE_TRUST_DAYS, SESSION_COOKIE, SESSION_DAYS, cookieOptions, deviceLabel, newToken, sha256, signSession } from "@/lib/auth";
import { headers } from "next/headers";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const jar = await cookies();
  // Tasdiq so'rovi aynan shu brauzerdan boshlangan bo'lishi shart
  if (jar.get(CHALLENGE_COOKIE)?.value !== id) return NextResponse.json({ status: "invalid" }, { status: 403 });

  const ch = must(await db().from("login_challenges").select("status,expires_at").eq("id", id).maybeSingle()) as { status: string; expires_at: string } | null;
  if (!ch) return NextResponse.json({ status: "invalid" }, { status: 404 });
  if (ch.status === "pending") {
    if (new Date(ch.expires_at) < new Date()) return NextResponse.json({ status: "expired" });
    return NextResponse.json({ status: "pending" });
  }
  if (ch.status === "denied") return NextResponse.json({ status: "denied" });
  if (ch.status !== "approved") return NextResponse.json({ status: "expired" });

  // approved -> used (faqat bir marta)
  const used = must(await db().from("login_challenges").update({ status: "used" }).eq("id", id).eq("status", "approved").select("id")) as { id: string }[];
  if (!used.length) return NextResponse.json({ status: "expired" });

  const token = newToken();
  const until = new Date(Date.now() + DEVICE_TRUST_DAYS * 86400000).toISOString();
  must(await db().from("devices").insert({ token_hash: sha256(token), label: deviceLabel((await headers()).get("user-agent")), trusted_until: until }));
  jar.set(DEVICE_COOKIE, token, cookieOptions(DEVICE_TRUST_DAYS));
  jar.set(SESSION_COOKIE, await signSession(), cookieOptions(SESSION_DAYS));
  jar.delete(CHALLENGE_COOKIE);
  return NextResponse.json({ status: "ok" });
}
