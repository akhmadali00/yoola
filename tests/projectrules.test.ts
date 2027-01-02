import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, cleanHandle, daysSince, newFollowers, progressPct, videosMade, viewsGained } from "../src/lib/projectrules.ts";
import { fetchInstagram, fetchYoutube } from "../src/lib/social.ts";

const base = { start_followers: 1000, start_videos: 10, start_views: 5000, target_videos: 20, followers: 1300, videos: 16, views: 9000, work_pct: 0 };

test("progress va o'sish", () => {
  assert.equal(newFollowers(base), 300);
  assert.equal(videosMade(base), 6);
  assert.equal(viewsGained(base), 4000);
  assert.equal(progressPct(base), 30);
  assert.equal(progressPct({ ...base, target_videos: 0, work_pct: 40 }), 40);
  assert.equal(progressPct({ ...base, videos: 100 }), 100);
  assert.equal(newFollowers({ ...base, followers: 900 }), -100);
});

test("kunlar va handle", () => {
  assert.equal(daysSince("2027-01-01", "2027-01-11"), 10);
  assert.equal(daysSince(null, "2027-01-11"), null);
  assert.equal(cleanHandle("@hadid.uzb"), "hadid.uzb");
  assert.equal(cleanHandle("https://www.instagram.com/hadid.uzb/?hl=en"), "hadid.uzb");
  assert.equal(cleanHandle("https://youtube.com/@hadid"), "hadid");
});

test("aggregate: har platformaning oxirgi snapshoti", () => {
  const a = aggregate([
    { platform: "instagram", day: "2027-01-01", followers: 100, views: null, videos: 5 },
    { platform: "instagram", day: "2027-01-02", followers: 120, views: null, videos: 6 },
    { platform: "youtube", day: "2027-01-01", followers: 50, views: 1000, videos: 3 },
  ]);
  assert.deepEqual(a, { followers: 170, views: 1000, videos: 9, platforms: 2 });
});

test("YouTube va Instagram javoblarini o'qish", async () => {
  const yt = await fetchYoutube("hadid", "k", async () => ({ ok: true, status: 200, json: async () => ({ items: [{ statistics: { subscriberCount: "12", viewCount: "345", videoCount: "7" } }] }) }));
  assert.deepEqual(yt, { followers: 12, views: 345, videos: 7 });
  await assert.rejects(fetchYoutube("x", "k", async () => ({ ok: true, status: 200, json: async () => ({ items: [] }) })), /topilmadi/);
  const ig = await fetchInstagram("hadid", "1", "t", async () => ({ ok: true, status: 200, json: async () => ({ business_discovery: { followers_count: 99, media_count: 4 } }) }));
  assert.deepEqual(ig, { followers: 99, views: null, videos: 4 });
  await assert.rejects(fetchInstagram("x", "1", "t", async () => ({ ok: false, status: 400, json: async () => ({ error: { message: "bad token" } }) })), /bad token/);
});
