import { test } from "node:test";
import assert from "node:assert/strict";
import { cellFor, discipline, dowOf, weekStartOf, weekStat, weekStreak, type Place } from "../src/lib/sportrules.ts";

// 2027-01-04 dushanba
const plan: Partial<Record<number, Place>> = { 1: "gym", 2: "home", 3: "gym", 4: "home", 5: "gym", 6: "home", 7: "rest" };
const mk = (...d: [string, "gym" | "home"][]) => new Map(d);

test("dowOf va weekStartOf", () => {
  assert.equal(dowOf("2027-01-04"), 1);
  assert.equal(dowOf("2027-01-10"), 7);
  assert.equal(weekStartOf("2027-01-08"), "2027-01-04");
  assert.equal(weekStartOf("2027-01-10"), "2027-01-04");
});

test("cellFor", () => {
  const done = mk(["2027-01-04", "gym"]);
  assert.equal(cellFor("2027-01-04", "2027-01-06", plan, done), "gym");
  assert.equal(cellFor("2027-01-05", "2027-01-06", plan, done), "missed");
  assert.equal(cellFor("2027-01-06", "2027-01-06", plan, done), "today");
  assert.equal(cellFor("2027-01-08", "2027-01-06", plan, done), "future");
  assert.equal(cellFor("2027-01-10", "2027-01-11", plan, done), "rest");
  assert.equal(cellFor("2027-01-05", "2027-01-06", {}, done), "none");
});

test("weekStat va discipline", () => {
  const done = mk(["2027-01-04", "gym"], ["2027-01-05", "home"], ["2027-01-06", "gym"]);
  assert.deepEqual(weekStat("2027-01-04", plan, done), { done: 3, planned: 6 });
  const d = discipline("2027-01-08", 5, plan, done); // 4..8 yanvar, bugun (8) hisobga olinmaydi: du, se, ch, pa
  assert.deepEqual(d, { done: 3, planned: 4, pct: 75 });
  assert.equal(discipline("2027-01-08", 5, {}, new Map()).pct, null);
});

test("weekStreak: o'tgan to'liq haftalar", () => {
  const all = new Map<string, "gym" | "home">();
  for (const w of ["2026-12-21", "2026-12-28"]) for (let i = 0; i < 6; i++) all.set(new Date(Date.parse(`${w}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10), "gym");
  assert.equal(weekStreak("2027-01-06", plan, all), 2); // 28-dek va 21-dek haftalari, 14-dek yo'q
  assert.equal(weekStreak("2027-01-06", {}, all), 0);
});
