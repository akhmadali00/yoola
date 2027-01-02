import { InlineKeyboard } from "grammy";
import { db, must } from "./db";
import { getTasks } from "./tasks";
import { getPosts, getShoots } from "./work";
import { addDaysYmd, dueReminders, instantOf, localYmd, minutesLabel, taskEvents, type EventLike } from "./taskrules";
import { checkinData } from "./digest";
import { checkinMessage, reminderMessage } from "./messages";
import { sendHtml } from "./telegram";
import { shortDate } from "./tz";

export async function allEvents(now: Date): Promise<EventLike[]> {
  const today = localYmd(now);
  const [tasks, posts, shoots] = await Promise.all([getTasks(), getPosts(today), getShoots(today)]);
  const events = taskEvents(tasks, now);
  for (const p of posts) {
    if (p.status === "posted" || !p.post_time || p.post_date > addDaysYmd(today, 1)) continue;
    events.push({ source: "post", id: p.id, title: `${p.channel}: ${p.title}`, label: "Post", place: null, date: p.post_date, time: p.post_time, reminders: [120, 60] });
  }
  for (const s of shoots) {
    if (!s.shoot_time || s.shoot_date > addDaysYmd(today, 2)) continue;
    events.push({ source: "shoot", id: s.id, title: s.topic, label: "Syomka", place: s.place, date: s.shoot_date, time: s.shoot_time, reminders: [1440, 60] });
  }
  return events;
}

/** Kun davomida xarajatlar yozilganini so'rash vaqtlari (Toshkent). Kechki hisobot 21:30 da alohida keladi. */
export const CHECKIN_SLOTS = ["11:00", "14:00", "17:00", "19:30"] as const;

/** Vaqti kelgan eslatmalarni va xarajat tekshiruvlarini Telegramga yuboradi. Har daqiqada chaqiriladi, takror yubormaydi. */
export async function runReminders(now = new Date()): Promise<number> {
  const events = await allEvents(now);
  const since = new Date(now.getTime() - 3 * 86400000).toISOString();
  const sentRows = (must(await db().from("reminders_sent").select("key").gte("sent_at", since)) ?? []) as { key: string }[];
  const sent = new Set(sentRows.map((r) => r.key));
  const due = dueReminders(events, now, sent);
  let n = 0;
  for (const r of due) {
    const ins = await db().from("reminders_sent").insert({ key: r.key });
    if (ins.error) continue; // boshqa chaqiruv allaqachon yuborgan
    const e = r.event;
    const when = e.date === localYmd(now) ? e.time : `${shortDate(new Date(`${e.date}T07:00:00Z`))}, ${e.time}`;
    const left = Math.max(1, Math.round((r.at.getTime() - now.getTime()) / 60000));
    const shown = Math.abs(left - r.minutes) <= 2 ? r.minutes : left; // kech qolgan bo'lsa haqiqiy qolgan vaqtni yozamiz
    const kb = e.source === "task" ? new InlineKeyboard().text("✅ Bajarildi", `td:${e.id}:${e.date}`) : undefined;
    try {
      await sendHtml(reminderMessage({ label: e.label, title: e.title, when: when ?? "", left: minutesLabel(shown), place: e.place }), kb ? { reply_markup: kb } : undefined);
      n++;
    } catch (err) {
      await db().from("reminders_sent").delete().eq("key", r.key); // yuborilmadi: keyingi daqiqada qayta uriniladi
      console.error("eslatma yuborilmadi", err instanceof Error ? err.message : err);
    }
  }

  // Xarajat tekshiruvi: slot vaqti kelgan bo'lsa (15 daqiqa ichida) va hali yuborilmagan bo'lsa
  const today = localYmd(now);
  for (const slot of CHECKIN_SLOTS) {
    const at = instantOf(today, slot);
    const key = `checkin:${today}:${slot}`;
    if (!at || now.getTime() < at.getTime() || now.getTime() - at.getTime() > 15 * 60000 || sent.has(key)) continue;
    const ins = await db().from("reminders_sent").insert({ key });
    if (ins.error) continue;
    try {
      await sendHtml(checkinMessage(await checkinData(now, slot)), { reply_markup: new InlineKeyboard().text("✅ Hammasi yozilgan", "ci:ok") });
      n++;
    } catch (err) {
      await db().from("reminders_sent").delete().eq("key", key);
      console.error("tekshiruv yuborilmadi", err instanceof Error ? err.message : err);
    }
  }
  if (now.getUTCMinutes() === 0) await db().from("reminders_sent").delete().lt("sent_at", new Date(now.getTime() - 7 * 86400000).toISOString());
  return n;
}
