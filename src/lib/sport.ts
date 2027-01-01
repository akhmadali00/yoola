import { db, must } from "./db";
import { getSetting, setSetting } from "./finance";
import type { Place } from "./sportrules";

export interface Workout { id: string; done_on: string; place: "gym" | "home"; title: string | null; minutes: number | null }
export interface Metric { id: string; measured_on: string; weight_kg: number; height_cm: number | null }
export type Plan = Partial<Record<number, Place>>;
export type PlanTitles = Partial<Record<number, string>>;

export async function getWorkouts(fromYmd: string): Promise<Workout[]> {
  return (must(await db().from("workouts").select("id,done_on,place,title,minutes").gte("done_on", fromYmd).order("done_on", { ascending: false })) ?? []) as Workout[];
}

export async function addWorkout(w: { done_on: string; place: "gym" | "home"; title: string | null; minutes: number | null }, source: "web" | "bot_text" | "bot_voice" = "web"): Promise<string> {
  const r = must(await db().from("workouts").insert({ ...w, title: w.title?.trim() || null, source }).select("id").single()) as { id: string };
  return r.id;
}

export async function deleteWorkout(id: string): Promise<void> {
  must(await db().from("workouts").delete().eq("id", id));
}

export async function getPlan(): Promise<{ plan: Plan; titles: PlanTitles }> {
  const rows = (must(await db().from("sport_plan").select("dow,place,title")) ?? []) as { dow: number; place: Place; title: string | null }[];
  const plan: Plan = {};
  const titles: PlanTitles = {};
  for (const r of rows) { plan[r.dow] = r.place; if (r.title) titles[r.dow] = r.title; }
  return { plan, titles };
}

export async function setPlanDay(dow: number, place: Place | "", title: string): Promise<void> {
  if (!place) must(await db().from("sport_plan").delete().eq("dow", dow));
  else must(await db().from("sport_plan").upsert({ dow, place, title: title.trim() || null }));
}

export async function getMetrics(limit = 12): Promise<Metric[]> {
  const rows = (must(await db().from("body_metrics").select("id,measured_on,weight_kg,height_cm").order("measured_on", { ascending: false }).limit(limit)) ?? []) as Metric[];
  return rows.map((r) => ({ ...r, weight_kg: Number(r.weight_kg) })).reverse();
}

export async function addMetric(measured_on: string, weight_kg: number, height_cm: number | null): Promise<void> {
  must(await db().from("body_metrics").insert({ measured_on, weight_kg, height_cm }));
  if (height_cm) await setSetting("height_cm", height_cm);
}

export async function deleteMetric(id: string): Promise<void> {
  must(await db().from("body_metrics").delete().eq("id", id));
}

export const getTargetWeight = () => getSetting("target_weight");
export const setTargetWeight = (v: number) => setSetting("target_weight", v);
export const getHeight = () => getSetting("height_cm");
