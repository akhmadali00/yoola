// Ijtimoiy tarmoqlardan ommaviy ko'rsatkichlarni olish (faqat rasmiy API'lar).
// YouTube: YOUTUBE_API_KEY kerak. Instagram: IG_USER_ID va IG_ACCESS_TOKEN (Meta Graph API, business_discovery) kerak.

export interface PlatformStats { followers: number | null; views: number | null; videos: number | null }
type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export async function fetchYoutube(handle: string, key: string, f: Fetcher = fetch as Fetcher): Promise<PlatformStats> {
  const url = `https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(handle.startsWith("@") ? handle : `@${handle}`)}&key=${encodeURIComponent(key)}`;
  const r = await f(url);
  const j = (await r.json()) as { items?: { statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string; hiddenSubscriberCount?: boolean } }[]; error?: { message?: string } };
  if (!r.ok) throw new Error(j.error?.message ?? `YouTube xatosi (${r.status})`);
  const s = j.items?.[0]?.statistics;
  if (!s) throw new Error("YouTube kanali topilmadi");
  return { followers: s.hiddenSubscriberCount ? null : Number(s.subscriberCount ?? 0), views: Number(s.viewCount ?? 0), videos: Number(s.videoCount ?? 0) };
}

export async function fetchInstagram(handle: string, igUserId: string, token: string, f: Fetcher = fetch as Fetcher): Promise<PlatformStats> {
  const fields = `business_discovery.username(${handle}){followers_count,media_count}`;
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(token)}`;
  const r = await f(url);
  const j = (await r.json()) as { business_discovery?: { followers_count?: number; media_count?: number }; error?: { message?: string } };
  if (!r.ok) throw new Error(j.error?.message ?? `Instagram xatosi (${r.status})`);
  const b = j.business_discovery;
  if (!b) throw new Error("Instagram akkaunti topilmadi (u biznes yoki creator akkaunt bo'lishi kerak)");
  return { followers: b.followers_count ?? null, views: null, videos: b.media_count ?? null };
}
