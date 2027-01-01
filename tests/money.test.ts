import { test } from "node:test";
import assert from "node:assert/strict";
import { fmt, parseAmount } from "../src/lib/money.ts";
import { startOfLocalDay, ymd } from "../src/lib/tz.ts";

test("fmt bo'sh joy bilan ajratadi", () => {
  assert.equal(fmt(4850000), "4 850 000");
  assert.equal(fmt(-1200), "−1 200");
});
test("parseAmount", () => {
  assert.equal(parseAmount("25 ming"), 25000);
  assert.equal(parseAmount("2,5 mln"), 2500000);
  assert.equal(parseAmount("3000"), 3000);
  assert.equal(parseAmount("salom"), null);
  assert.equal(parseAmount("1 145 000"), 1145000);
  assert.equal(parseAmount("1.145.000"), 1145000);
  assert.equal(parseAmount("2 500 000 so'm"), 2500000);
  assert.equal(parseAmount("50 ming"), 50000);
  assert.equal(parseAmount("12 ming 500"), 12000);
});
test("parseAmount valyutani rad etadi", () => {
  assert.equal(parseAmount("$10"), null);
  assert.equal(parseAmount("10$"), null);
  assert.equal(parseAmount("10 usd"), null);
  assert.equal(parseAmount("15 dollar"), null);
});
test("Toshkent kun boshi", () => {
  // 2027-01-01 02:00 Toshkent = 2026-12-31 21:00 UTC; kun boshi 2026-12-31 19:00 UTC
  const d = new Date("2026-12-31T21:00:00Z");
  assert.equal(startOfLocalDay(d).toISOString(), "2026-12-31T19:00:00.000Z");
  assert.equal(ymd(d), "2027-01-01");
});
