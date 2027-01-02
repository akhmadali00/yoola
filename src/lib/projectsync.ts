import { db, must } from "./db";
import { aggregate, type Snapshot } from "./projectrules";
import { fetchInstagram, fetchYoutube } from "./social";
import { localYmd } from "./taskrules";

export interface SyncReport { project: string; notes: string[] }

/** Har bir loyihaning Instagram/YouTube ko'rsatkichlarini olib, snapshot saqlaydi va loyiha jamini yangilaydi. */
export async function syncProjects(now = new Date()): Promise<SyncReport[]> {
  const ytKey = process.env.YOUTUBE_API_KEY;
  const igUser = process.env.IG_USER_ID;
  const igToken = process.env.IG_ACCESS_TOKEN;
  const projects = (must(await db().from("projects").select("id,name,ig_handle,yt_handle")) ?? []) as { id: string; name: string; ig_handle: string; yt_handle: string }[];
  const day = localYmd(now);
  const reports: SyncReport[] = [];

  for (const p of projects) {
    const notes: string[] = [];
    const save = async (platform: "instagram" | "youtube", s: { followers: number | null; views: number | null; videos: number | null }) => {
      must(await db().from("project_snapshots").upsert({ project_id: p.id, platform, day, followers: s.followers, views: s.views, videos: s.videos }, { onConflict: "project_id,platform,day" }));
    };
    if (p.yt_handle) {
      if (!ytKey) notes.push("YouTube: YOUTUBE_API_KEY qo'yilmagan");
      else try { await save("youtube", await fetchYoutube(p.yt_handle, ytKey)); notes.push("YouTube: yangilandi"); } catch (e) { notes.push(`YouTube: ${e instanceof Error ? e.message : "xato"}`); }
    }
    if (p.ig_handle) {
      if (!igUser || !igToken) notes.push("Instagram: IG_USER_ID va IG_ACCESS_TOKEN qo'yilmagan");
      else try { await save("instagram", await fetchInstagram(p.ig_handle, igUser, igToken)); notes.push("Instagram: yangilandi"); } catch (e) { notes.push(`Instagram: ${e instanceof Error ? e.message : "xato"}`); }
    }
    if (p.yt_handle || p.ig_handle) {
      const snaps = (must(await db().from("project_snapshots").select("platform,day,followers,views,videos").eq("project_id", p.id)) ?? []) as Snapshot[];
      const a = aggregate(snaps);
      const patch: Record<string, unknown> = { synced_at: now.toISOString(), sync_note: notes.join("; ").slice(0, 400) };
      if (a.platforms > 0) Object.assign(patch, { followers: a.followers, videos: a.videos, views: a.views });
      must(await db().from("projects").update(patch).eq("id", p.id));
    }
    reports.push({ project: p.name, notes });
  }
  return reports;
}
