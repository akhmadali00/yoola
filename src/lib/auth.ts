import { SignJWT, jwtVerify } from "jose";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { env } from "./env";

export const SESSION_COOKIE = "yoola_session";
export const DEVICE_COOKIE = "yoola_device";
export const CHALLENGE_COOKIE = "yoola_challenge";
export const SESSION_DAYS = 30;
export const DEVICE_TRUST_DAYS = 30;

const secretKey = () => new TextEncoder().encode(env("SESSION_SECRET"));

export async function signSession(): Promise<string> {
  return new SignJWT({ role: "owner" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("owner")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return payload.sub === "owner";
  } catch {
    return false;
  }
}

/** Server komponent / action ichida: sessiya bormi? */
export async function isLoggedIn(): Promise<boolean> {
  const c = await cookies();
  return verifySessionToken(c.get(SESSION_COOKIE)?.value);
}

/** Server action'lar uchun: sessiya yo'q bo'lsa xato beradi. */
export async function requireSession(): Promise<void> {
  if (!(await isLoggedIn())) throw new Error("Tizimga kirilmagan");
}

export const cookieOptions = (days: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: days * 86400,
});

// Telegram Mini App ichida cookie ishonchli ishlashi uchun
export const miniAppCookieOptions = (days: number) => ({
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  path: "/",
  maxAge: days * 86400,
});

export function newToken(): string {
  return randomBytes(32).toString("hex");
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
}

/** User-Agent dan qisqa qurilma nomi: "Windows, Chrome" */
export function deviceLabel(ua: string | null): string {
  const s = ua ?? "";
  const os = /Windows/i.test(s) ? "Windows" : /iPhone|iPad/i.test(s) ? "iPhone" : /Android/i.test(s) ? "Android" : /Mac OS/i.test(s) ? "Mac" : /Linux/i.test(s) ? "Linux" : "Noma'lum qurilma";
  const br = /Edg\//i.test(s) ? "Edge" : /OPR\//i.test(s) ? "Opera" : /Chrome\//i.test(s) ? "Chrome" : /Firefox\//i.test(s) ? "Firefox" : /Safari\//i.test(s) ? "Safari" : "brauzer";
  return `${os}, ${br}`;
}

export { verifyTelegramInitData } from "./initdata";
