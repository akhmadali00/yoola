import Anthropic from "@anthropic-ai/sdk";
import { env, optionalEnv } from "./env";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type ParsedEntry, type ParsedTask, type ParsedWorkout } from "./types";
import { ymd } from "./tz";

const TOOL: Anthropic.Tool = {
  name: "record_entries",
  description: "Foydalanuvchi xabaridagi barcha pul yozuvlarini qaytaradi.",
  input_schema: {
    type: "object",
    properties: {
      entries: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["expense", "income", "loan_in", "loan_out", "repay_out", "repay_in"], description: "expense=chiqim, income=kirim, loan_in=qarz oldim, loan_out=qarz berdim, repay_out=qarzimni to'ladim, repay_in=menga qarzni qaytarishdi" },
            amount: { type: "integer", description: "So'mda, butun son. '25 ming'=25000, '3 mln'=3000000" },
            category: { type: ["string", "null"], description: "Faqat expense/income uchun, ro'yxatdagi turkumlardan biri" },
            project: { type: ["string", "null"], description: "Loyiha nomi (ro'yxatdan), bo'lmasa null" },
            party: { type: ["string", "null"], description: "Qarz bo'yicha shaxs/tashkilot ismi" },
            note: { type: ["string", "null"], description: "Qisqa izoh" },
            due: { type: ["string", "null"], description: "Qarz qaytarish sanasi YYYY-MM-DD, bo'lmasa null" },
            occurredOn: { type: ["string", "null"], description: "Aniq sana aytilgan bo'lsa YYYY-MM-DD, aks holda null (bugun)" },
            existingDebt: { type: "boolean", description: "Faqat loan_in/loan_out uchun: xabarda 'eski qarz', 'avvalgi qarz', 'oldin bergan/olgan edim' kabi aytilsa true (pul hozir harakatlanmagan, qarz avvaldan bor). Yangi qarz olish/berish bo'lsa false." },
            account: { type: ["string", "null"], enum: ["cash", "card", null], description: "cash=naqd pul ('naqd', 'qo'lda', 'cash'), card=karta ('karta', 'kartadan', 'click', 'payme', 'terminal'). Aytilmagan bo'lsa null" },
          },
          required: ["kind", "amount"],
        },
      },
    },
    required: ["entries"],
  },
};

export async function parseEntries(text: string, projects: string[], now = new Date()): Promise<ParsedEntry[]> {
  const client = new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") });
  const system = [
    "Siz o'zbek tilidagi (ba'zan rus so'zlari aralash) moliyaviy xabarlarni tahlil qilasiz.",
    `Bugun: ${ymd(now)}.`,
    `Chiqim turkumlari: ${EXPENSE_CATEGORIES.join(", ")}.`,
    `Kirim turkumlari: ${INCOME_CATEGORIES.join(", ")}.`,
    `Mavjud loyihalar: ${projects.length ? projects.join(", ") : "yo'q"}. Xabarda loyiha tilga olinsa, aynan shu ro'yxatdagi nomni yozing.`,
    "Summalarni so'mda butun son qilib yozing. Taxmin qilmang: summa aytilmagan bo'lsa, yozuv qo'shmang.",
    "Bitta xabarda bir nechta yozuv bo'lishi mumkin.",
    "Agar qarz avvaldan mavjud bo'lsa ('eski qarz' deyilsa), existingDebt=true qiling: bunda pul hozir kirmaydi ham, chiqmaydi ham.",
    "Pul naqdmi yoki kartadami aytilgan bo'lsa account maydonini to'ldiring, aytilmagan bo'lsa null qoldiring.",
    "Pul bilan bog'liq bo'lmagan xabar uchun entries bo'sh massiv bo'lsin.",
  ].join("\n");

  const res = await client.messages.create({
    model: optionalEnv("ANTHROPIC_MODEL") ?? "claude-haiku-5-5",
    max_tokens: 1024,
    system,
    tools: [TOOL],
    tool_choice: { type: "tool", name: "record_entries" },
    messages: [{ role: "user", content: text }],
  });
  const block = res.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") return [];
  const raw = (block.input as { entries?: Partial<ParsedEntry>[] }).entries ?? [];
  return raw
    .filter((e) => e.kind && Number.isFinite(e.amount) && (e.amount as number) > 0)
    .map((e) => ({
      kind: e.kind!,
      amount: Math.round(e.amount as number),
      category: e.category ?? null,
      project: e.project ?? null,
      party: e.party ?? null,
      note: e.note ?? null,
      due: e.due ?? null,
      occurredOn: e.occurredOn ?? null,
      account: e.account === "cash" || e.account === "card" ? e.account : null,
      existingDebt: (e.kind === "loan_in" || e.kind === "loan_out") && e.existingDebt === true,
    }));
}


const TASK_TOOL: Anthropic.Tool = {
  name: "record_tasks",
  description: "Vazifa, uchrashuv yoki biror joyga borish rejalarini qaytaradi (eslatma so'ralgan yoki reja aytilgan xabarlar uchun).",
  input_schema: {
    type: "object",
    properties: {
      tasks: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string", description: "Qisqa nomi" },
            kind: { type: "string", enum: ["task", "meeting", "visit"], description: "task=vazifa, meeting=uchrashuv, visit=biror joyga borish" },
            date: { type: "string", description: "YYYY-MM-DD. 'ertaga', 'juma kuni' kabilarni bugungi sanadan hisoblang. Aytilmasa bugun." },
            time: { type: ["string", "null"], description: "HH:MM (24 soat) yoki null" },
            place: { type: ["string", "null"], description: "Uchrashuv yoki borish joyi" },
            repeat: { type: "string", enum: ["once", "daily", "every_other_day"], description: "once=bir marta, daily=har kuni, every_other_day=kunora" },
            reminders: { type: "array", items: { type: "integer", minimum: 1, maximum: 10080 }, description: "Foydalanuvchi aytgan aniq daqiqa soni, o'zgartirmasdan ( '5 daqiqa oldin' = 5, 'yarim soat' = 30, '1 soat' = 60, '1 kun' = 1440). Aytilmagan bo'lsa bo'sh massiv." },
            category: { type: "string", enum: ["Ish", "Shaxsiy", "Boshqa"] },
          },
          required: ["title", "kind", "date"],
        },
      },
    },
    required: ["tasks"],
  },
};

const WORKOUT_TOOL: Anthropic.Tool = {
  name: "record_workouts",
  description: "Bajarilgan sport mashg'ulotlarini qaytaradi (zalda yoki uyda).",
  input_schema: {
    type: "object",
    properties: {
      workouts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            place: { type: "string", enum: ["gym", "home"], description: "gym=zal, home=uyda/ko'chada" },
            title: { type: ["string", "null"], description: "Nima qilingani: 'ko'krak mashqi', 'yugurish 5 km'" },
            minutes: { type: ["integer", "null"], description: "Davomiyligi daqiqada" },
            date: { type: "string", description: "YYYY-MM-DD, aytilmasa bugun" },
          },
          required: ["place", "date"],
        },
      },
    },
    required: ["workouts"],
  },
};

export interface ParsedMessage { entries: ParsedEntry[]; tasks: ParsedTask[]; workouts: ParsedWorkout[] }

const WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Telegram xabari: pul yozuvi, vazifa/uchrashuv yoki sport mashg'uloti (yoki bir nechtasi) */
export async function parseMessage(text: string, projects: string[], now = new Date()): Promise<ParsedMessage> {
  const client = new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") });
  const today = ymd(now);
  const wd = WEEKDAYS[new Date(`${today}T00:00:00Z`).getUTCDay()];
  const system = [
    "Siz o'zbek tilidagi (ba'zan rus so'zlari aralash) xabarlarni tahlil qilasiz. Xabar uchta narsadan biri (yoki bir nechtasi) bo'lishi mumkin:",
    "1) Pul yozuvi (kirim, chiqim, qarz): record_entries.",
    "2) Vazifa, eslatma, uchrashuv yoki biror joyga borish rejasi: record_tasks.",
    "3) Bajarilgan sport mashg'uloti: record_workouts.",
    `Bugun: ${today} (${wd}). Nisbiy sanalarni ('ertaga', 'indinga', 'juma kuni') shu sanadan hisoblang.`,
    `Chiqim turkumlari: ${EXPENSE_CATEGORIES.join(", ")}. Kirim turkumlari: ${INCOME_CATEGORIES.join(", ")}.`,
    `Mavjud loyihalar: ${projects.length ? projects.join(", ") : "yo'q"}.`,
    "Summalarni so'mda butun son qiling ('25 ming'=25000). Summa aytilmagan bo'lsa pul yozuvi qo'shmang.",
    "Pul naqdmi yoki kartadami aytilgan bo'lsa account maydonini to'ldiring. 'Eski qarz' deyilsa existingDebt=true.",
    "Aloqasi bo'lmagan xabar uchun barcha massivlarni bo'sh qoldiring. Faqat kerakli asboblarni chaqiring.",
  ].join("\n");

  const res = await client.messages.create({
    model: optionalEnv("ANTHROPIC_MODEL") ?? "claude-haiku-5-5",
    max_tokens: 1500,
    system,
    tools: [TOOL, TASK_TOOL, WORKOUT_TOOL],
    tool_choice: { type: "any" },
    messages: [{ role: "user", content: text }],
  });

  const out: ParsedMessage = { entries: [], tasks: [], workouts: [] };
  for (const b of res.content) {
    if (b.type !== "tool_use") continue;
    const input = b.input as Record<string, unknown>;
    if (b.name === "record_entries") out.entries.push(...cleanEntries((input.entries ?? []) as Partial<ParsedEntry>[]));
    if (b.name === "record_tasks") out.tasks.push(...cleanTasks((input.tasks ?? []) as Partial<ParsedTask>[], today));
    if (b.name === "record_workouts") out.workouts.push(...cleanWorkouts((input.workouts ?? []) as Partial<ParsedWorkout>[], today));
  }
  return out;
}

function cleanEntries(raw: Partial<ParsedEntry>[]): ParsedEntry[] {
  return raw
    .filter((e) => e.kind && Number.isFinite(e.amount) && (e.amount as number) > 0)
    .map((e) => ({
      kind: e.kind!, amount: Math.round(e.amount as number), category: e.category ?? null, project: e.project ?? null,
      party: e.party ?? null, note: e.note ?? null, due: e.due ?? null, occurredOn: e.occurredOn ?? null,
      account: e.account === "cash" || e.account === "card" ? e.account : null,
      existingDebt: (e.kind === "loan_in" || e.kind === "loan_out") && e.existingDebt === true,
    }));
}

function cleanTasks(raw: Partial<ParsedTask>[], today: string): ParsedTask[] {
  return raw.filter((t) => t.title && t.title.trim()).map((t) => {
    const time = t.time && HHMM.test(t.time) ? t.time : null;
    const reminders = (t.reminders ?? []).filter((m) => Number.isInteger(m) && m >= 1 && m <= 10080);
    return {
      title: t.title!.trim(),
      kind: t.kind === "meeting" || t.kind === "visit" ? t.kind : "task",
      date: t.date && YMD.test(t.date) ? t.date : today,
      time,
      place: t.place?.trim() || null,
      repeat: t.repeat === "daily" || t.repeat === "every_other_day" ? t.repeat : "once",
      reminders: time ? (reminders.length ? reminders : [60, 10]) : [],
      category: t.category === "Ish" || t.category === "Boshqa" ? t.category : "Shaxsiy",
    };
  });
}

function cleanWorkouts(raw: Partial<ParsedWorkout>[], today: string): ParsedWorkout[] {
  return raw.map((w) => ({
    place: w.place === "home" ? "home" : "gym",
    title: w.title?.trim() || null,
    minutes: Number.isFinite(w.minutes) && (w.minutes as number) > 0 ? Math.round(w.minutes as number) : null,
    date: w.date && YMD.test(w.date) ? w.date : today,
  }));
}
