import { db, must } from "./db";

import { GOAL_CATEGORIES, type GoalCategory } from "./goals-const";
export { GOAL_CATEGORIES };
export type { GoalCategory };

export interface Goal {
  id: string; title: string; category: GoalCategory; budget: number; saved: number; pct: number;
  due_month: string | null; done_at: string | null;
}

export async function getGoals(): Promise<Goal[]> {
  const rows = (must(await db().from("goals").select("id,title,category,budget,saved,pct,due_month,done_at").order("created_at")) ?? []) as Goal[];
  return rows.map((g) => ({ ...g, budget: Number(g.budget), saved: Number(g.saved) }));
}

export async function addGoal(g: { title: string; category: GoalCategory; budget: number; due_month: string | null }): Promise<void> {
  must(await db().from("goals").insert({ title: g.title.trim(), category: g.category, budget: g.budget, due_month: g.due_month }));
}

export async function updateGoalProgress(id: string, patch: { saved?: number; pct?: number }): Promise<void> {
  must(await db().from("goals").update(patch).eq("id", id));
}

export async function setGoalDone(id: string, done: boolean): Promise<void> {
  must(await db().from("goals").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id));
}

export async function deleteGoal(id: string): Promise<void> {
  must(await db().from("goals").delete().eq("id", id));
}

/** Foiz: byudjetli maqsadda jamg'arma/byudjet, aks holda qo'lda kiritilgan foiz. Bajarilgan bo'lsa 100. */
export function goalPct(g: Pick<Goal, "budget" | "saved" | "pct" | "done_at">): number {
  if (g.done_at) return 100;
  if (g.budget > 0) return Math.min(100, Math.round((g.saved / g.budget) * 100));
  return g.pct;
}

/** Muddatgacha necha oy qolgan (kamida 1) */
export function monthsLeft(dueMonth: string | null, todayYmd: string): number | null {
  if (!dueMonth) return null;
  const [y, m] = dueMonth.split("-").map(Number);
  const [ty, tm] = todayYmd.split("-").map(Number);
  return Math.max(1, (y - ty) * 12 + (m - tm));
}

/** Oyiga ajratish kerak bo'lgan summa (mingga yaxlitlangan) */
export function monthlyNeed(g: Pick<Goal, "budget" | "saved" | "done_at" | "due_month">, todayYmd: string): number {
  const months = monthsLeft(g.due_month, todayYmd);
  if (g.done_at || !g.budget || !months) return 0;
  return Math.max(0, Math.round((g.budget - g.saved) / months / 1000) * 1000);
}
