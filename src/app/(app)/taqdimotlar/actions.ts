"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { ACCESS_LABEL, addPresentation, deletePresentation, type Access } from "@/lib/presentations";
import type { ActionResult } from "../moliya/actions";

export async function presentationAddAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const title = String(fd.get("title") ?? "").trim();
  if (!title) return { ok: false, message: "Nomini kiriting" };
  let url = String(fd.get("url") ?? "").trim();
  if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
  if (url) { try { new URL(url); } catch { return { ok: false, message: "Havola noto'g'ri" }; } }
  const access = String(fd.get("access")) as Access;
  const slides = Math.round(Number(fd.get("slides")));
  await addPresentation({ title, project: String(fd.get("project") ?? "").trim() || null, slides: Number.isFinite(slides) && slides > 0 ? Math.min(slides, 999) : 0, url: url || null, access: access in ACCESS_LABEL ? access : "only_me" });
  revalidatePath("/taqdimotlar");
  return { ok: true, message: "Qo'shildi" };
}

export async function presentationDeleteAction(fd: FormData): Promise<void> {
  await requireSession();
  await deletePresentation(String(fd.get("id")));
  revalidatePath("/taqdimotlar");
}
