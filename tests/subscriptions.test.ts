import { test } from "node:test";
import assert from "node:assert/strict";
import { dueDayIn, nextDue, remindersFor } from "../src/lib/subscriptions.ts";

// Toshkent = UTC+5. 2027-02-25 12:00 Toshkent = 07:00 UTC
const at = (iso: string) => new Date(iso);

test("dueDayIn: 31-kun fevralda 28 ga tushadi", () => {
  assert.equal(dueDayIn(2027, 1, 31), 28);
  assert.equal(dueDayIn(2028, 1, 31), 29);
  assert.equal(dueDayIn(2027, 3, 31), 30);
  assert.equal(dueDayIn(2027, 0, 5), 5);
});

test("nextDue: shu oyda yoki keyingi oyda", () => {
  assert.deepEqual(nextDue(5, at("2027-01-01T07:00:00Z")), { date: "2027-01-05", daysLeft: 4 });
  assert.deepEqual(nextDue(1, at("2027-01-01T07:00:00Z")), { date: "2027-01-01", daysLeft: 0 });
  assert.deepEqual(nextDue(1, at("2027-01-15T07:00:00Z")), { date: "2027-02-01", daysLeft: 17 });
  assert.deepEqual(nextDue(31, at("2027-02-01T07:00:00Z")), { date: "2027-02-28", daysLeft: 27 });
});

test("nextDue: yil almashuvi", () => {
  assert.deepEqual(nextDue(3, at("2027-12-20T07:00:00Z")), { date: "2028-01-03", daysLeft: 14 });
});

test("remindersFor: 3, 2, 1 kun oldin va bugun", () => {
  const subs = [{ id: "a", day_of_month: 28 }, { id: "b", day_of_month: 31 }, { id: "c", day_of_month: 10 }];
  const days = (iso: string) => remindersFor(subs, at(iso)).map((r) => `${r.sub.id}:${r.daysLeft}`);
  assert.deepEqual(days("2027-02-25T07:00:00Z"), ["a:3", "b:3"]); // 28-fevral: a (28) va b (31 -> 28)
  assert.deepEqual(days("2027-02-27T07:00:00Z"), ["a:1", "b:1"]);
  assert.deepEqual(days("2027-02-28T07:00:00Z"), ["a:0", "b:0"]);
  assert.deepEqual(days("2027-03-07T07:00:00Z"), ["c:3"]);
  assert.deepEqual(days("2027-03-15T07:00:00Z"), []);
});

test("remindersFor: oy chegarasidan o'tadi", () => {
  const subs = [{ id: "x", day_of_month: 2 }];
  const r = remindersFor(subs, at("2027-01-30T07:00:00Z")).map((q) => q.daysLeft);
  assert.deepEqual(r, [3]);
});
