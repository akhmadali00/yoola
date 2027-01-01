"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { GOAL_CATEGORIES, addGoal, deleteGoal, setGoalDone, updateGoalProgress, type GoalCategory } from "@/lib/goals";
import { parseAmount } from "@/lib/money";
import type { ActionResult } from "../moliya/actions";

const refresh = () => revalidatePath("/maqsadlar");

export async function goalAddAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const title = String(fd.get("title") ?? "").trim();
  if (!title) return { ok: false, message: "Maqsad nomini kiriting" };
  const raw = String(fd.get("budget") ?? "").trim();
  const budget = raw ? parseAmount(raw) : 0;
  if (raw && budget === null) return { ok: false, message: "Byudjetni so'mda kiriting (masalan 5 mln)" };
  const cat = String(fd.get("category")) as GoalCategory;
  const n = Number(fd.get("due"));
  const unit = String(fd.get("unit"));
  let due: string | null = null;
  if (Number.isFinite(n) && n > 0) {
    const d = new Date(Date.now() + 5 * 3600e3);
    const months = unit === "year" ? n * 12 : n;
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + Math.round(months), 1));
    due = t.toISOString().slice(0, 10);
  }
  await addGoal({ title, category: GOAL_CATEGORIES.includes(cat) ? cat : "Shaxsiy", budget: budget ?? 0, due_month: due });
  refresh();
  return { ok: true, message: "Qo'shildi" };
}

export async function goalProgressAction(fd: FormData): Promise<void> {
  await requireSession();
  const id = String(fd.get("id"));
  if (fd.has("saved")) {
    const v = parseAmount(String(fd.get("saved") ?? ""));
    if (v !== null) await updateGoalProgress(id, { saved: v });
  } else {
    const p = Number(fd.get("pct"));
    if (Number.isFinite(p)) await updateGoalProgress(id, { pct: Math.max(0, Math.min(100, Math.round(p))) });
  }
  refresh();
}

export async function goalDoneAction(fd: FormData): Promise<void> {
  await requireSession();
  await setGoalDone(String(fd.get("id")), String(fd.get("done")) === "1");
  refresh();
}

export async function goalDeleteAction(fd: FormData): Promise<void> {
  await requireSession();
  await deleteGoal(String(fd.get("id")));
  refresh();
}
