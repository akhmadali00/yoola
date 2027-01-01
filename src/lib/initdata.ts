import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Telegram Mini App initData imzosini tekshiradi.
 * Qaytaradi: foydalanuvchi ID (yaroqli bo'lsa) yoki null.
 */
export function verifyTelegramInitData(initData: string, botToken: string, maxAgeSec = 86400, now = Date.now()): number | null {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const authDate = Number(params.get("auth_date"));
  if (!authDate || now / 1000 - authDate > maxAgeSec) return null;
  try {
    const user = JSON.parse(params.get("user") ?? "{}");
    return typeof user.id === "number" ? user.id : null;
  } catch {
    return null;
  }
}
