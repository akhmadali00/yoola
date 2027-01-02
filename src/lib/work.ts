import { db, must } from "./db";

export interface ProjectFull {
  id: string; name: string; kind: string; platforms: string; work_pct: number; ads_note: string;
  new_followers: number; videos: number; views: number; reserve: number;
  start_date: string | null; start_followers: number; start_videos: number; start_views: number; target_videos: number;
  followers: number; ig_handle: string; yt_handle: string; synced_at: string | null; sync_note: string;
}
export const PROJECT_KINDS = { performance: "Performance", brand: "Shaxsiy brend" } as const;
const PCOLS = "id,name,kind,platforms,work_pct,ads_note,new_followers,videos,views,reserve,start_date,start_followers,start_videos,start_views,target_videos,followers,ig_handle,yt_handle,synced_at,sync_note";

export async function getProjectsFull(): Promise<ProjectFull[]> {
  const rows = (must(await db().from("projects").select(PCOLS).order("created_at")) ?? []) as ProjectFull[];
  return rows.map((p) => ({ ...p, views: Number(p.views), start_views: Number(p.start_views) }));
}

export interface NewProject {
  name: string; kind: string; start_date: string | null; ig_handle: string; yt_handle: string;
  start_followers: number; start_videos: number; start_views: number; target_videos: number;
}

export async function addProject(p: NewProject): Promise<string> {
  const platforms = [p.ig_handle && "Instagram", p.yt_handle && "YouTube"].filter(Boolean).join(", ");
  // Boshlang'ich qiymatlar hozirgi qiymat ham bo'ladi: o'sish 0 dan boshlanadi
  const r = must(await db().from("projects").insert({
    name: p.name.trim(), kind: p.kind, platforms, start_date: p.start_date, ig_handle: p.ig_handle, yt_handle: p.yt_handle,
    start_followers: p.start_followers, start_videos: p.start_videos, start_views: p.start_views, target_videos: p.target_videos,
    followers: p.start_followers, videos: p.start_videos, views: p.start_views,
  }).select("id").single()) as { id: string };
  return r.id;
}

export async function updateProject(id: string, patch: Partial<Omit<ProjectFull, "id" | "name">>): Promise<void> {
  must(await db().from("projects").update(patch).eq("id", id));
}

export async function deleteProject(id: string): Promise<void> {
  must(await db().from("projects").delete().eq("id", id));
}

export interface Shoot { id: string; shoot_date: string; shoot_time: string | null; place: string | null; topic: string; project_id: string | null }
export async function getShoots(fromYmd: string): Promise<Shoot[]> {
  return (must(await db().from("shoots").select("id,shoot_date,shoot_time,place,topic,project_id").gte("shoot_date", fromYmd).order("shoot_date").order("shoot_time")) ?? []) as Shoot[];
}
export async function addShoot(s: Omit<Shoot, "id">): Promise<void> {
  must(await db().from("shoots").insert(s));
}
export async function deleteShoot(id: string): Promise<void> {
  must(await db().from("shoots").delete().eq("id", id));
}

export const POST_STATUS = { preparing: "Tayyorlanmoqda", pending: "Tasdiq kutilmoqda", approved: "Tasdiqlandi", posted: "Joylandi" } as const;
export type PostStatus = keyof typeof POST_STATUS;
export interface Post { id: string; post_date: string; post_time: string | null; channel: string; title: string; project_id: string | null; status: PostStatus }
export async function getPosts(fromYmd: string): Promise<Post[]> {
  return (must(await db().from("posts").select("id,post_date,post_time,channel,title,project_id,status").gte("post_date", fromYmd).order("post_date").order("post_time")) ?? []) as Post[];
}
export async function addPost(p: Omit<Post, "id">): Promise<void> {
  must(await db().from("posts").insert(p));
}
export async function setPostStatus(id: string, status: PostStatus): Promise<void> {
  must(await db().from("posts").update({ status }).eq("id", id));
}
export async function deletePost(id: string): Promise<void> {
  must(await db().from("posts").delete().eq("id", id));
}
