import { describe, expect, it } from "vitest";
import {
  VIDEOS, YOUTUBE_CHANNEL, durationLabel, shortPath, shortSlug, videoByShortSlug, videoForPage, videoJsonLd, videosForCountry, youtubeLandingPath,
} from "@/lib/guide/videos";
import { dayPlanBySlug } from "@/lib/guide/city-day-plans";
import { guideCountry } from "@/lib/guide/guide-page";
import { cityBySlug } from "@/lib/guide/cities";
import { parseItinerarySlug } from "@/lib/guide/itineraries";

/** true if the path is a real /guides/<country>/<slug> page */
function pageExists(path: string): boolean {
  const m = /^\/guides\/([a-z-]+)(?:\/([a-z0-9-]+))?$/.exec(path);
  if (!m) return false;
  const c = guideCountry(m[1]);
  if (!c) return false;
  if (!m[2]) return true;
  return !!(dayPlanBySlug(c.id, m[2]) || parseItinerarySlug(c, m[2]) || cityBySlug(c, m[2]));
}

describe("videos data", () => {
  for (const v of VIDEOS) {
    it(`${v.title}: valid entry`, () => {
      expect(v.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(v.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/);
      expect(durationLabel(v.duration)).not.toBe("");
      expect(pageExists(v.page)).toBe(true);
      expect(guideCountry(v.countryId)).not.toBeNull();
      expect(v.description.length).toBeGreaterThan(50);
    });
  }

  it("ids, pages and short links are unique", () => {
    expect(new Set(VIDEOS.map((v) => v.id)).size).toBe(VIDEOS.length);
    expect(new Set(VIDEOS.map((v) => v.page)).size).toBe(VIDEOS.length);
    expect(new Set(VIDEOS.map((v) => shortSlug(v))).size).toBe(VIDEOS.length);
  });

  it("Seoul: the facts from YouTube", () => {
    const v = videoForPage("/guides/south-korea/seoul-3-day-itinerary")!;
    expect(v).toMatchObject({ id: "2wR8dEvgFEo", title: "3 Days in Seoul Itinerary (The Route That Never Backtracks)", publishedAt: "2026-12-08T06:21:19Z", duration: "PT2M55S", city: "Seoul" });
    expect(videosForCountry("south-korea")).toContain(v);
    expect(shortPath(v)).toBe("/yt/seoul");
    expect(videoByShortSlug("seoul")).toBe(v);
    expect(youtubeLandingPath(v)).toBe("/guides/south-korea/seoul-3-day-itinerary?utm_source=youtube&utm_medium=video&utm_campaign=seoul");
  });

  it("VideoObject has everything Google's video rich results need, from the data", () => {
    const v = VIDEOS[0];
    const ld = videoJsonLd(v);
    expect(ld).toEqual({
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: v.title,
      description: v.description,
      thumbnailUrl: [`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`],
      uploadDate: v.publishedAt,
      duration: v.duration,
      embedUrl: `https://www.youtube.com/embed/${v.id}`,
      contentUrl: `https://www.youtube.com/watch?v=${v.id}`,
    });
  });

  it("durations", () => {
    expect(durationLabel("PT2M55S")).toBe("2:55");
    expect(durationLabel("PT1H2M3S")).toBe("1:02:03");
    expect(durationLabel("PT45S")).toBe("0:45");
    expect(durationLabel("nope")).toBe("");
  });

  it("channel", () => {
    expect(YOUTUBE_CHANNEL.url).toBe("https://www.youtube.com/@bucketlisttravellers-z8l");
    expect(YOUTUBE_CHANNEL.id).toBe("UC9La6lpEfZboLKVfCDERrSA");
  });

  it("Tokyo: the facts from YouTube and /yt/tokyo", () => {
    const v = videoForPage("/guides/japan/tokyo-3-day-itinerary")!;
    expect(v).toMatchObject({ id: "10Io8cFhGK8", publishedAt: "2026-12-10T22:00:24Z", duration: "PT8M4S", city: "Tokyo" });
    expect(durationLabel(v.duration)).toBe("8:04");
    expect(shortPath(v)).toBe("/yt/tokyo");
    expect(youtubeLandingPath(v)).toBe("/guides/japan/tokyo-3-day-itinerary?utm_source=youtube&utm_medium=video&utm_campaign=tokyo");
    expect(videosForCountry("japan")).toEqual([v]);
  });
});
