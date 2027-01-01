"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { addPost, addProject, addShoot, deletePost, deleteShoot, setPostStatus, updateProject, POST_STATUS, type PostStatus } from "@/lib/work";
import { localYmd } from "@/lib/taskrules";
import type { ActionResult } from "../moliya/actions";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const int = (v: FormDataEntryValue | null, max = 1e12): number => {
  const n = Math.round(Number(String(v ?? "").replace(/\s/g, "")));
  return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
};
const refresh = () => { revalidatePath("/ish"); revalidatePath("/"); };

export async function projectAddAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Nomini kiriting" };
  try {
    await addProject(name, String(fd.get("kind")) === "brand" ? "brand" : "performance", String(fd.get("platforms") ?? ""));
  } catch {
    return { ok: false, message: "Bu nomli loyiha bor" };
  }
  refresh();
  return { ok: true, message: "Qo'shildi" };
}

export async function projectUpdateAction(fd: FormData): Promise<void> {
  await requireSession();
  await updateProject(String(fd.get("id")), {
    platforms: String(fd.get("platforms") ?? "").trim(),
    work_pct: int(fd.get("work_pct"), 100),
    ads_note: String(fd.get("ads_note") ?? "").trim(),
    new_followers: int(fd.get("new_followers"), 1e9),
    videos: int(fd.get("videos"), 1e6),
    views: int(fd.get("views")),
    reserve: int(fd.get("reserve"), 1e6),
  });
  refresh();
}

export async function shootAddAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const topic = String(fd.get("topic") ?? "").trim();
  const date = String(fd.get("date") ?? "");
  const time = String(fd.get("time") ?? "");
  if (!topic || !YMD.test(date)) return { ok: false, message: "Mavzu va sanani kiriting" };
  if (time && !HHMM.test(time)) return { ok: false, message: "Vaqt noto'g'ri" };
  await addShoot({ shoot_date: date, shoot_time: time || null, place: String(fd.get("place") ?? "").trim() || null, topic, project_id: String(fd.get("project") ?? "") || null });
  refresh();
  return { ok: true, message: "Qo'shildi" };
}

export async function shootDeleteAction(fd: FormData): Promise<void> {
  await requireSession();
  await deleteShoot(String(fd.get("id")));
  refresh();
}

export async function postAddAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireSession();
  const title = String(fd.get("title") ?? "").trim();
  const date = String(fd.get("date") ?? "");
  const time = String(fd.get("time") ?? "");
  if (!title) return { ok: false, message: "Post nomini kiriting" };
  if (time && !HHMM.test(time)) return { ok: false, message: "Vaqt noto'g'ri" };
  await addPost({ post_date: YMD.test(date) ? date : localYmd(new Date()), post_time: time || null, channel: String(fd.get("channel") ?? "").trim() || "Instagram", title, project_id: String(fd.get("project") ?? "") || null, status: "preparing" });
  refresh();
  return { ok: true, message: "Qo'shildi" };
}

export async function postStatusAction(fd: FormData): Promise<void> {
  await requireSession();
  const s = String(fd.get("status")) as PostStatus;
  if (s in POST_STATUS) await setPostStatus(String(fd.get("id")), s);
  refresh();
}

export async function postDeleteAction(fd: FormData): Promise<void> {
  await requireSession();
  await deletePost(String(fd.get("id")));
  refresh();
}
