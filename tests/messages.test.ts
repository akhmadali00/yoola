import { test } from "node:test";
import assert from "node:assert/strict";
import { bar, checkinMessage, dayLabel, entryCard, eveningMessage, esc, morningMessage, num } from "../src/lib/messages.ts";

test("yordamchilar", () => {
  assert.equal(esc("a<b>&c"), "a&lt;b&gt;&amp;c");
  assert.equal(num(1234567), "1 234 567");
  assert.equal(bar(50, 10), "▰▰▰▰▰▱▱▱▱▱");
  assert.equal(bar(250, 4), "▰▰▰▰");
  assert.equal(dayLabel("2027-01-02"), "2-yanvar, shanba");
});

const bal = { total: 300, cash: 100, card: 200 };

test("ertalabki xabar: reja bor va yo'q", () => {
  const empty = morningMessage({ date: "2027-01-02", balance: bal, overdue: [], today: [], workout: null, shoots: [], posts: [], subs: [], debts: [] });
  assert.match(empty, /kun bo'sh/);
  const full = morningMessage({
    date: "2027-01-02", balance: bal,
    overdue: [{ title: "Eski <ish>", kind: "task", date: "2027-01-01" }],
    today: [{ title: "Meros", kind: "meeting", time: "10:00", place: "Ofis", isNew: true }],
    workout: { plan: "Zalda: ko'krak", doneToday: false, weekDone: 1, weekPlanned: 3 },
    shoots: [{ title: "Reels", time: "15:00" }], posts: [], subs: [{ title: "Netflix", amount: 50000, when: "ertaga" }], debts: [],
  });
  assert.match(full, /Muddati o'tgan/);
  assert.match(full, /Eski &lt;ish&gt;/);
  assert.match(full, /🆕/);
  assert.match(full, /hafta 1\/3/);
  assert.match(full, /Netflix/);
});

test("xarajat tekshiruvi", () => {
  assert.match(checkinMessage({ count: 0, expense: 0, last: null, slot: "11:00" }), /bitta ham xarajat yozilmagan/);
  const m = checkinMessage({ count: 3, expense: 125000, last: { time: "14:12", text: "Tushlik", amount: 45000 }, slot: "14:00" });
  assert.match(m, /125 000 so'm/);
  assert.match(m, /14:12/);
});

test("kechki hisobot", () => {
  const m = eveningMessage({
    date: "2027-01-02", income: 0, expense: 70000, cats: [{ category: "Oziq-ovqat", total: 45000 }, { category: "Transport", total: 25000 }],
    doneTasks: [{ title: "A", kind: "task" }], leftTasks: [{ title: "B" }], overdueCount: 2,
    workout: { done: { place: "gym", title: "ko'krak", minutes: 60 }, planned: true }, monthPct: 35, balance: bal, tomorrow: [{ title: "Ertangi", time: "09:00" }], dueSoon: [],
  });
  for (const re of [/Kun yakuni/, /70 000 so'm/, /Oziq-ovqat/, /Bajarilgan<\/b> \(1\)/, /Qolgan<\/b> \(3\)/, /zalda, ko'krak, 60 daq/, /35%/, /Ertaga/]) assert.match(m, re);
});

test("yozuv kartochkasi", () => {
  const c = entryCard({ kind: "expense", kindLabel: "Chiqim", amount: 25000, accountLabel: "Karta", category: "Transport", project: null, party: null, due: null, note: "taksi <1>", occurredOn: null });
  assert.match(c, /💸/);
  assert.match(c, /taksi &lt;1&gt;/);
});
