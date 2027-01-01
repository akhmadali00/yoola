"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { parseEntries } from "@/lib/ai";
import { addExistingDebt, deleteDebt, addRecurring, createProject, deleteTransaction, getProjects, removeRecurring, repayDebt, saveEntry, setCategoryLimit, setSetting } from "@/lib/finance";
import { parseAmount } from "@/lib/money";
import type { ParsedEntry } from "@/lib/types";
import { EXPENSE_CATEGORIES } from "@/lib/types";

export type ActionResult = { ok: boolean; message?: string };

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
  await saveEntry({ kind: dir === "lent" ? "loan_out" : "loan_in", amount, category: null, project: null, party, note: null, due, occurredOn: null }, "web");
  revalidatePath("/moliya");
  return { ok: true, message: "Qo'shildi" };
}

export async function repayAction(fd: FormData): Promise<void> {
  await requireSession();
  const amount = parseAmount(String(fd.get("amount") ?? ""));
  if (!amount) return;
  await repayDebt(String(fd.get("id")), amount);
  revalidatePath("/moliya");
}

export async function limitAction(fd: FormData): Promise<void> {
  await requireSession();
  const v = parseAmount(String(fd.get("limit") ?? "")) ?? 0;
  const cat = String(fd.get("category"));
  if (cat === "__monthly") await setSetting("monthly_limit", v);
  else if ((EXPENSE_CATEGORIES as readonly string[]).includes(cat)) await setCategoryLimit(cat, v);
  revalidatePath("/moliya");
}

export async function openingBalanceAction(fd: FormData): Promise<void> {
  await requireSession();
  const raw = String(fd.get("amount") ?? "").trim();
  const neg = raw.startsWith("-");
  const v = parseAmount(raw.replace("-", ""));
  if (v === null) return;
  await setSetting("opening_balance", neg ? -v : v);
  revalidatePath("/moliya");
  revalidatePath("/");
}

export async function recurringAction(fd: FormData): Promise<void> {
  await requireSession();
  const title = String(fd.get("title") ?? "").trim();
  const amount = parseAmount(String(fd.get("amount") ?? ""));
  const day = Number(fd.get("day"));
  if (!title || !amount || !(day >= 1 && day <= 31)) return;
  await addRecurring(title, amount, day);
  revalidatePath("/moliya");
}

export async function removeRecurringAction(fd: FormData): Promise<void> {
  await requireSession();
  await removeRecurring(String(fd.get("id")));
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
