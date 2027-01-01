import { db, must } from "./db";

export interface ProjectFull {
  id: string; name: string; kind: string; platforms: string; work_pct: number; ads_note: string;
  new_followers: number; videos: number; views: number; reserve: number;
}
export const PROJECT_KINDS = { performance: "Performance", brand: "Shaxsiy brend" } as const;

export async function getProjectsFull(): Promise<ProjectFull[]> {
  const rows = (must(await db().from("projects").select("id,name,kind,platforms,work_pct,ads_note,new_followers,videos,views,reserve").order("created_at")) ?? []) as ProjectFull[];
  return rows.map((p) => ({ ...p, views: Number(p.views) }));
}

export async function addProject(name: string, kind: string, platforms: string): Promise<void> {
  must(await db().from("projects").insert({ name: name.trim(), kind, platforms: platforms.trim() }));
}

export async function updateProject(id: string, patch: Partial<Omit<ProjectFull, "id" | "name">>): Promise<void> {
  must(await db().from("projects").update(patch).eq("id", id));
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
