import { createHmac } from "node:crypto";

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Muhit o'zgaruvchisi topilmadi: ${name}`);
  return v;
}
export function optionalEnv(name: string): string | undefined {
  return process.env[name] || undefined;
}

/** SESSION_SECRET'dan boshqa maxfiy qatorlarni hosil qiladi (alohida kiritish shart emas). */
export function derivedSecret(purpose: string): string {
  return createHmac("sha256", env("SESSION_SECRET")).update(purpose).digest("hex");
}

/** Sayt manzili: APP_URL bo'lsa shu, aks holda Vercel bergan domen. */
export function appUrl(): string {
  const a = optionalEnv("APP_URL");
  if (a) return a.replace(/\/$/, "");
  const v = optionalEnv("VERCEL_PROJECT_PRODUCTION_URL") ?? optionalEnv("VERCEL_URL");
  if (v) return `https://${v}`;
  throw new Error("Sayt manzili aniqlanmadi (APP_URL)");
}
