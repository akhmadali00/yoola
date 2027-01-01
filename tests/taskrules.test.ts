import { test } from "node:test";
import assert from "node:assert/strict";
import { dueReminders, groupOf, instantOf, isDoneOn, minutesLabel, occursOn, shownDate, taskEvents, type TaskLike } from "../src/lib/taskrules.ts";

const base: TaskLike = { id: "t1", title: "Uchrashuv", kind: "meeting", place: "Ofis", due_date: "2027-01-10", due_time: "14:00", repeat: "once", reminders: [60, 10], done_at: null, last_done_on: null };

test("instantOf: Toshkent vaqtidan UTC ga", () => {
  assert.equal(instantOf("2027-01-10", "14:00")?.toISOString(), "2027-01-10T09:00:00.000Z");
  assert.equal(instantOf("2027-01-10", null), null);
});

test("occursOn: bir martalik, har kuni, kunora", () => {
  assert.equal(occursOn(base, "2027-01-10"), true);
  assert.equal(occursOn(base, "2027-01-11"), false);
  const daily = { ...base, repeat: "daily" as const };
  assert.equal(occursOn(daily, "2027-01-09"), false);
  assert.equal(occursOn(daily, "2027-02-01"), true);
  const alt = { ...base, repeat: "every_other_day" as const };
  assert.deepEqual(["2027-01-10", "2027-01-11", "2027-01-12", "2027-01-13"].map((d) => occursOn(alt, d)), [true, false, true, false]);
});

test("shownDate: takroriy keyingi kelishini ko'rsatadi", () => {
  const alt = { ...base, repeat: "every_other_day" as const };
  assert.equal(shownDate(alt, "2027-01-11"), "2027-01-12");
  assert.equal(shownDate(alt, "2027-01-12"), "2027-01-12");
  assert.equal(shownDate({ ...base, repeat: "daily" }, "2027-03-01"), "2027-03-01");
  assert.equal(shownDate(base, "2027-03-01"), "2027-01-10");
});

test("isDoneOn va groupOf", () => {
  assert.equal(isDoneOn({ repeat: "once", done_at: "2027-01-10T10:00:00Z", last_done_on: null }, "2027-01-10"), true);
  assert.equal(isDoneOn({ repeat: "daily", done_at: null, last_done_on: "2027-01-10" }, "2027-01-11"), false);
  assert.equal(groupOf("2027-01-09", "2027-01-10"), "overdue");
  assert.equal(groupOf("2027-01-10", "2027-01-10"), "today");
  assert.equal(groupOf("2027-01-11", "2027-01-10"), "tomorrow");
  assert.equal(groupOf("2027-01-20", "2027-01-10"), "later");
});

test("minutesLabel", () => {
  assert.deepEqual([1440, 120, 60, 30, 10].map(minutesLabel), ["1 kun", "2 soat", "1 soat", "30 daqiqa", "10 daqiqa"]);
});

test("dueReminders: 14:00 uchrashuvga 1 soat va 10 daqiqa qolganda", () => {
  const events = taskEvents([base], new Date("2027-01-10T07:00:00Z")); // 12:00 Toshkent
  assert.equal(events.length, 1);
  const at = (iso: string, sent = new Set<string>()) => dueReminders(events, new Date(iso), sent).map((r) => r.minutes);
  assert.deepEqual(at("2027-01-10T07:30:00Z"), []); // 12:30, hali erta
  assert.deepEqual(at("2027-01-10T08:00:30Z"), [60]); // 13:00
  assert.deepEqual(at("2027-01-10T08:50:10Z"), [10]); // 13:50
  assert.deepEqual(at("2027-01-10T08:00:30Z", new Set(["task:t1:2027-01-10:60"])), []); // allaqachon yuborilgan
  assert.deepEqual(at("2027-01-10T09:05:00Z"), []); // voqea o'tib bo'lgan
  assert.deepEqual(at("2027-01-10T08:30:00Z"), []); // 60 daqiqalik eslatma oynasi (15 daq) o'tib ketgan
});

test("taskEvents: bajarilgan va soatsiz vazifalar eslatilmaydi, ertangi kun uchun 1 kun oldin", () => {
  const now = new Date("2027-01-09T04:00:00Z"); // 9-yanvar 09:00
  const day = { ...base, reminders: [1440] };
  const ev = taskEvents([day], now);
  assert.equal(ev.length, 1);
  const r = dueReminders(ev, new Date("2027-01-09T09:00:30Z"), new Set()); // 9-yanvar 14:00, 1 kun oldin
  assert.deepEqual(r.map((x) => x.minutes), [1440]);
  assert.equal(taskEvents([{ ...base, done_at: "2027-01-09T00:00:00Z" }], now).length, 0);
  assert.equal(taskEvents([{ ...base, due_time: null }], now).length, 0);
});
