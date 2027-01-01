import Anthropic from "@anthropic-ai/sdk";
import { env, optionalEnv } from "./env";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type ParsedEntry } from "./types";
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
