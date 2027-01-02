// Loyiha progressi va o'sishi (sof mantiq, boshqa modullarga bog'lanmaydi).

export interface ProjectStats {
  start_followers: number; start_videos: number; start_views: number; target_videos: number;
  followers: number; videos: number; views: number; work_pct: number;
}

export const newFollowers = (p: Pick<ProjectStats, "followers" | "start_followers">): number => p.followers - p.start_followers;
export const videosMade = (p: Pick<ProjectStats, "videos" | "start_videos">): number => Math.max(0, p.videos - p.start_videos);
export const viewsGained = (p: Pick<ProjectStats, "views" | "start_views">): number => Math.max(0, p.views - p.start_views);

/** Reja bo'lsa: tayyor videolar / reja. Reja yo'q bo'lsa qo'lda kiritilgan foiz. */
export function progressPct(p: Pick<ProjectStats, "videos" | "start_videos" | "target_videos" | "work_pct">): number {
  if (p.target_videos > 0) return Math.min(100, Math.round((videosMade(p) / p.target_videos) * 100));
  return p.work_pct;
}

export const daysSince = (startYmd: string | null, todayYmd: string): number | null =>
  startYmd ? Math.max(0, Math.round((Date.parse(`${todayYmd}T00:00:00Z`) - Date.parse(`${startYmd}T00:00:00Z`)) / 86400000)) : null;

export interface Snapshot { platform: string; day: string; followers: number | null; views: number | null; videos: number | null }

/** Har bir platformaning eng oxirgi snapshoti bo'yicha jami */
export function aggregate(snaps: Snapshot[]): { followers: number; views: number; videos: number; platforms: number } {
  const latest = new Map<string, Snapshot>();
  for (const s of snaps) {
    const cur = latest.get(s.platform);
    if (!cur || s.day > cur.day) latest.set(s.platform, s);
  }
  let followers = 0, views = 0, videos = 0;
  for (const s of latest.values()) { followers += s.followers ?? 0; views += s.views ?? 0; videos += s.videos ?? 0; }
  return { followers, views, videos, platforms: latest.size };
}

/** "@name", "https://instagram.com/name/" -> "name" */
export function cleanHandle(input: string): string {
  let s = input.trim();
  s = s.replace(/^https?:\/\/(www\.)?(instagram\.com|youtube\.com)\//i, "").replace(/^@/, "");
  s = s.split(/[/?#]/)[0].replace(/^@/, "");
  return s.trim();
}
