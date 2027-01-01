"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { parseEntries } from "@/lib/ai";
import { addExistingDebt, addSubscription, correctBalances, createProject, deleteDebt, deleteTransaction, getProjects, removeSubscription, repayDebt, saveEntry, setCategoryLimit, setSetting, updateSubscription } from "@/lib/finance";
import { hasCurrency, parseAmount } from "@/lib/money";
import type { Account, ParsedEntry } from "@/lib/types";
import { EXPENSE_CATEGORIES } from "@/lib/types";

export type ActionResult = { ok: boolean; message?: string };

const accountOf = (v: FormDataEntryValue | null): Account => (String(v) === "cash" ? "cash" : "card");

export async function parseAction(text: string): Promise<{ entries: ParsedEntry[]; error?: string }> {
  await requireSession();
  if (!text.trim()) return { entries: [] };
  try {
    const projects = (await getProjects()).map((p) => p.name);
    return { entries: await parseEntries(text, projects) };
  } catch {
    return { entries: [], error: "Tushunib bo'lmadi, qayta urinib ko'ring." };
  }
}

export async function confirmAction(entries: ParsedEntry[]): Promise<ActionResult> {
  await requireSession();
  const warnings: string[] = [];
  for (const e of entries) {
    if (!(e.amount > 0)) continue;
    const r = await saveEntry(e, "web");
    if (r.warning) warnings.push(r.warning);
  }
  revalidatePath("/moliya");
  revalidatePath("/");
  return { ok: true, message: warnings.join(" ") || undefined };
}

export async function debtAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const dir = String(fd.get("dir"));
  const party = String(fd.get("party") ?? "").trim();
  const amount = parseAmount(String(fd.get("amount") ?? ""));
  const due = String(fd.get("due") ?? "") || null;
  if (!party || !amount) return { ok: false, message: "Kim va summani kiriting" };
  if (String(fd.get("kind")) === "existing") {
    await addExistingDebt(dir === "lent" ? "lent" : "borrowed", party, amount, due);
    revalidatePath("/moliya");
    revalidatePath("/");
    return { ok: true, message: "Eski qarz qo'shildi (balans o'zgarmadi)" };
  }
  await saveEntry({ kind: dir === "lent" ? "loan_out" : "loan_in", amount, category: null, project: null, party, note: null, due, occurredOn: null, account: accountOf(fd.get("account")) }, "web");
  revalidatePath("/moliya");
  return { ok: true, message: "Qo'shildi" };
}

export async function repayAction(fd: FormData): Promise<void> {
  await requireSession();
  const amount = parseAmount(String(fd.get("amount") ?? ""));
  if (!amount) return;
  await repayDebt(String(fd.get("id")), amount, accountOf(fd.get("account")));
  revalidatePath("/moliya");
  revalidatePath("/");
}

export async function limitAction(fd: FormData): Promise<void> {
  await requireSession();
  const rawLimit = String(fd.get("limit") ?? "").trim();
  const v = rawLimit === "0" ? 0 : parseAmount(rawLimit);
  if (v === null) return;
  const cat = String(fd.get("category"));
  if (cat === "__monthly") await setSetting("monthly_limit", v);
  else if ((EXPENSE_CATEGORIES as readonly string[]).includes(cat)) await setCategoryLimit(cat, v);
  revalidatePath("/moliya");
}

function signedAmount(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  const neg = t.startsWith("-");
  const v = parseAmount(t.replace("-", ""));
  return v === null ? null : neg ? -v : v;
}

/** Haqiqiy naqd va karta qoldig'ini kiritish: bo'sh qoldirilgani o'zgarmaydi. */
export async function balancesAction(fd: FormData): Promise<void> {
  await requireSession();
  await correctBalances({ cash: signedAmount(String(fd.get("cash") ?? "")), card: signedAmount(String(fd.get("card") ?? "")) });
  revalidatePath("/moliya");
  revalidatePath("/");
}

const SUB_ERR = "Nomi, summa (so'mda, masalan 50 ming yoki 120000) va oyning kunini (1–31) to'g'ri kiriting";

function subFields(fd: FormData): { title: string; amount: number; day: number } | { error: string } {
  const title = String(fd.get("title") ?? "").trim();
  const rawAmount = String(fd.get("amount") ?? "");
  if (hasCurrency(rawAmount)) return { error: "Summani so'mda kiriting (dollar hozircha qo'llab-quvvatlanmaydi). Masalan: 120000 yoki 120 ming" };
  const amount = parseAmount(rawAmount);
  const day = Number(fd.get("day"));
  if (!title || !amount || !Number.isInteger(day) || day < 1 || day > 31) return { error: SUB_ERR };
  return { title, amount, day };
}

export async function subscriptionAddAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const f = subFields(fd);
  if ("error" in f) return { ok: false, message: f.error };
  try {
    await addSubscription(f.title, f.amount, f.day);
  } catch {
    return { ok: false, message: "Saqlab bo'lmadi, summa juda katta yoki baza javob bermadi" };
  }
  revalidatePath("/moliya");
  return { ok: true, message: "Qo'shildi" };
}

export async function subscriptionUpdateAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const f = subFields(fd);
  if ("error" in f) return { ok: false, message: f.error };
  try {
    await updateSubscription(String(fd.get("id")), { title: f.title, amount: f.amount, day_of_month: f.day });
  } catch {
    return { ok: false, message: "Saqlab bo'lmadi" };
  }
  revalidatePath("/moliya");
  return { ok: true, message: "Saqlandi" };
}

export async function subscriptionToggleAction(fd: FormData): Promise<void> {
  await requireSession();
  await updateSubscription(String(fd.get("id")), { active: String(fd.get("active")) === "true" });
  revalidatePath("/moliya");
}

export async function subscriptionRemoveAction(fd: FormData): Promise<void> {
  await requireSession();
  await removeSubscription(String(fd.get("id")));
  revalidatePath("/moliya");
}

export async function projectAction(fd: FormData): Promise<void> {
  await requireSession();
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return;
  await createProject(name).catch(() => {});
  revalidatePath("/moliya");
}

export async function deleteTxAction(fd: FormData): Promise<void> {
  await requireSession();
  await deleteTransaction(String(fd.get("id")));
  revalidatePath("/moliya");
  revalidatePath("/");
}

export async function deleteDebtAction(fd: FormData): Promise<void> {
  await requireSession();
  await deleteDebt(String(fd.get("id")));
  revalidatePath("/moliya");
  revalidatePath("/");
}
