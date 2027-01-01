import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyTelegramInitData } from "../src/lib/initdata.ts";

const TOKEN = "123:ABC";
function build(user: object, authDate: number, token = TOKEN, tamper = false) {
  const params: Record<string, string> = { auth_date: String(authDate), user: JSON.stringify(user), query_id: "q1" };
  const dcs = Object.entries(params).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const hash = createHmac("sha256", secret).update(dcs).digest("hex");
  if (tamper) params.user = JSON.stringify({ id: 999 });
  return new URLSearchParams({ ...params, hash }).toString();
}
const now = Date.now();

test("to'g'ri imzo: foydalanuvchi ID qaytadi", () => {
  assert.equal(verifyTelegramInitData(build({ id: 42 }, Math.floor(now / 1000)), TOKEN, 86400, now), 42);
});
test("o'zgartirilgan ma'lumot rad etiladi", () => {
  assert.equal(verifyTelegramInitData(build({ id: 42 }, Math.floor(now / 1000), TOKEN, true), TOKEN, 86400, now), null);
});
test("boshqa bot tokeni rad etiladi", () => {
  assert.equal(verifyTelegramInitData(build({ id: 42 }, Math.floor(now / 1000), "other"), TOKEN, 86400, now), null);
});
test("eskirgan auth_date rad etiladi", () => {
  assert.equal(verifyTelegramInitData(build({ id: 42 }, Math.floor(now / 1000) - 2 * 86400), TOKEN, 86400, now), null);
});
test("hash yo'q bo'lsa rad etiladi", () => {
  assert.equal(verifyTelegramInitData("auth_date=1&user=%7B%7D", TOKEN, 86400, now), null);
});
