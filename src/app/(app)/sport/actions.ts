"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { addMetric, addWorkout, deleteMetric, deleteWorkout, setPlanDay, setTargetWeight } from "@/lib/sport";
import { localYmd } from "@/lib/taskrules";
import type { ActionResult } from "../moliya/actions";

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const num = (v: FormDataEntryValue | null): number | null => {
  const n = Number(String(v ?? "").replace(",", ".").trim());
  return String(v ?? "").trim() && Number.isFinite(n) && n > 0 ? n : null;
};
const done = () => { revalidatePath("/sport"); revalidatePath("/"); };

export async function workoutAddAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const date = String(fd.get("date") ?? "");
  const today = localYmd(new Date());
  if (YMD.test(date) && date > today) return { ok: false, message: "Kelajak sanasi bo'lmaydi" };
  const minutes = num(fd.get("minutes"));
  await addWorkout({ done_on: YMD.test(date) ? date : today, place: String(fd.get("place")) === "home" ? "home" : "gym", title: String(fd.get("title") ?? "").trim() || null, minutes: minutes ? Math.round(minutes) : null });
  done();
  return { ok: true, message: "Saqlandi" };
}

export async function workoutDeleteAction(fd: FormData): Promise<void> {
  await requireSession();
  await deleteWorkout(String(fd.get("id")));
  done();
}

export async function planAction(fd: FormData): Promise<void> {
  await requireSession();
  for (let dow = 1; dow <= 7; dow++) {
    const place = String(fd.get(`p${dow}`) ?? "");
    await setPlanDay(dow, place === "gym" || place === "home" || place === "rest" ? place : "", String(fd.get(`t${dow}`) ?? ""));
  }
  done();
}

export async function metricAddAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const w = num(fd.get("weight"));
  if (!w || w > 400) return { ok: false, message: "Vaznni kiriting (kg)" };
  const h = num(fd.get("height"));
  await addMetric(localYmd(new Date()), w, h && h > 80 && h < 260 ? h : null);
  const target = num(fd.get("target"));
  if (target && target < 400) await setTargetWeight(target);
  done();
  return { ok: true, message: "Saqlandi" };
}

export async function metricDeleteAction(fd: FormData): Promise<void> {
  await requireSession();
  await deleteMetric(String(fd.get("id")));
  done();
}
