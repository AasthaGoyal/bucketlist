import { describe, expect, it } from "vitest";
import { INSPO, QUOTES, perfectIn, quoteFor, shoulderOf, surprise, whyItFits } from "@/lib/inspiration";
import { COUNTRIES } from "@/lib/guide/destinations";
import { isPhotoFile, photoFromSummary, thumbAt } from "@/lib/photos";
import { commonsPhoto } from "@/lib/commons";

describe("inspiration data", () => {
  it("has a photo, best months and vibes for every guide country", () => {
    for (const c of COUNTRIES) {
      const i = INSPO[c.id];
      expect(i, c.id).toBeTruthy();
      expect(i.img, c.id).toMatch(/^[0-9a-f]\/[0-9a-f]{2}\/.+\.(jpe?g|webp)$/i);
      expect(i.best.length, c.id).toBeGreaterThan(0);
      expect(i.best.every((m) => m >= 0 && m <= 11)).toBe(true);
      expect(i.vibes.length).toBeGreaterThan(0);
    }
  });
});

describe("shoulder months", () => {
  it("are the neighbours of best runs, wrapping the year", () => {
    expect(shoulderOf([5, 6, 7])).toEqual([4, 8]);
    expect(shoulderOf([11, 0, 1])).toEqual([2, 10]);
    expect(shoulderOf([4, 5, 8])).toEqual([3, 6, 7, 9]);
  });
});

describe("perfect next month", () => {
  it("only suggests best or shoulder months, best first, then vibe match", () => {
    const picks = perfectIn(0, { traveler_types: ["relax"], budget_style: "mid" }, { limit: 50 });
    expect(picks.length).toBeGreaterThan(3);
    for (const p of picks) {
      const ok = p.kind === "best" ? p.inspo.best.includes(0) : shoulderOf(p.inspo.best).includes(0);
      expect(ok, p.id).toBe(true);
    }
    const firstShoulder = picks.findIndex((p) => p.kind === "shoulder");
    if (firstShoulder > 0) expect(picks.slice(firstShoulder).every((p) => p.kind === "shoulder")).toBe(true);
    const bests = picks.filter((p) => p.kind === "best");
    expect(bests[0].matches).toContain("relax");
  });
  it("skips visited countries", () => {
    const egypt = COUNTRIES.find((c) => c.id === "egypt")!;
    expect(perfectIn(0, {}, { skipCodes: [egypt.code], limit: 50 }).some((p) => p.id === "egypt")).toBe(false);
  });
});

describe("surprise me", () => {
  it("never picks a visited country and matches a vibe", () => {
    const visited = COUNTRIES.filter((c) => c.id !== "peru" && c.id !== "nepal").map((c) => c.code);
    for (let k = 0; k < 10; k++) {
      const p = surprise({ traveler_types: ["adventure"] }, { skipCodes: visited, from: 3, random: () => k / 10 });
      expect(["peru", "nepal"]).toContain(p?.id);
    }
  });
  it("respects a shoestring budget and the next-6-months window", () => {
    for (let k = 0; k < 20; k++) {
      const p = surprise({ budget_style: "shoestring" }, { from: 0, random: () => k / 20 })!;
      expect(p.country.dailyUsd[0]).toBeLessThanOrEqual(90);
      expect(p.nextMonth).toBeGreaterThanOrEqual(1);
      expect(p.nextMonth).toBeLessThanOrEqual(6);
      expect(p.inspo.best).toContain(p.nextMonth);
    }
  });
  it("explains why it fits", () => {
    const p = surprise({ traveler_types: ["foodie"] }, { from: 2, random: () => 0 })!;
    expect(whyItFits(p)).toMatch(/You love/);
  });
});

describe("quotes", () => {
  it("rotate and wrap", () => {
    expect(quoteFor(0)).toBe(QUOTES[0]);
    expect(quoteFor(QUOTES.length)).toBe(QUOTES[0]);
    expect(quoteFor(-1)).toBe(QUOTES[QUOTES.length - 1]);
  });
});

describe("photos", () => {
  it("accepts only real photos", () => {
    expect(isPhotoFile("https://x/a.jpg?utm=1")).toBe(true);
    expect(isPhotoFile("https://x/Flag_of_X.svg.png")).toBe(false);
    expect(photoFromSummary({ originalimage: { source: "https://upload.wikimedia.org/wikipedia/commons/9/9a/Map.svg.png", width: 2000 } })).toBeNull();
  });
  it("builds Wikimedia thumbnail URLs", () => {
    expect(thumbAt("https://upload.wikimedia.org/wikipedia/commons/a/ae/Kyoto.jpg", 1280)).toBe("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Kyoto.jpg/1280px-Kyoto.jpg");
    expect(thumbAt("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Kyoto.jpg/330px-Kyoto.jpg?x=1", 500)).toBe("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Kyoto.jpg/500px-Kyoto.jpg");
    const p = photoFromSummary({ originalimage: { source: "https://upload.wikimedia.org/wikipedia/commons/a/ae/Kyoto.jpg", width: 4000 } })!;
    expect(p.url).toContain("/1280px-Kyoto.jpg");
    expect(p.page).toBe("https://commons.wikimedia.org/wiki/File:Kyoto.jpg");
    expect(commonsPhoto("a/ae/Kyoto.jpg", 960)?.url).toBe("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Kyoto.jpg/960px-Kyoto.jpg");
  });
});

import { checkedAgo, checkedCount, dayPace, lightenSuggestion } from "@/lib/itinerary";

describe("checked badges", () => {
  const now = new Date("2026-11-20T10:00:00Z");
  it("say how long ago a place was checked", () => {
    expect(checkedAgo("2026-11-20T01:00:00Z", now)).toBe("today");
    expect(checkedAgo("2026-11-19T23:00:00Z", now)).toBe("yesterday");
    expect(checkedAgo("2026-11-17T10:00:00Z", now)).toBe("3 days ago");
    expect(checkedAgo("2026-10-30T10:00:00Z", now)).toBe("3 weeks ago");
    expect(checkedAgo("2026-03-01T10:00:00Z", now)).toBe("Mar 2026");
    expect(checkedAgo(null, now)).toBeNull();
  });
  it("count live places vs your own, ignoring journeys", () => {
    expect(checkedCount([{ place_id: "a", category: "food" }, { place_id: null, category: "custom" }, { place_id: null, category: "transport" }])).toEqual({ checked: 1, own: 1 });
  });
});

describe("pace meter", () => {
  const it_ = (n: number, dur = 90, step = 0.01) =>
    Array.from({ length: n }, (_, k) => ({ id: `i${k}`, title: `Place ${k}`, category: "sight", duration_min: dur, lat: 47 + k * step, lng: 8, sort_order: k, locked: false, day_index: 0 }));
  it("rates light, normal and overloaded days", () => {
    expect(dayPace(it_(2, 60)).level).toBe("easy");
    expect(dayPace(it_(4, 90)).level).toBe("balanced");
    expect(dayPace(it_(7, 120, 0.05)).level).toBe("packed");
  });
  it("feels packed sooner for slow travellers", () => {
    const day = it_(4, 100);
    expect(dayPace(day, "packed").level).not.toBe("packed");
    expect(["balanced", "packed"]).toContain(dayPace(day, "slow").level);
    expect(dayPace(day, "slow").score).toBe(dayPace(day, "packed").score);
  });
  it("suggests moving the longest unlocked card to the lightest day of the same stop", () => {
    const d0 = it_(7, 120, 0.05);
    d0[3] = { ...d0[3], duration_min: 240 };
    d0[5] = { ...d0[5], duration_min: 300, locked: true };
    const d1 = it_(1, 60).map((x) => ({ ...x, id: "x", day_index: 1 }));
    const s = lightenSuggestion(0, [d0, d1], [0, 1]);
    expect(s?.item.id).toBe("i3");
    expect(s?.to).toBe(1);
    expect(lightenSuggestion(0, [d0, d1], [0])).toBeNull();
  });
});

import { tasteFrom } from "@/lib/api";

describe("taste from ratings", () => {
  it("avoids 👎 places and learns loved categories", () => {
    const t = tasteFrom([
      { place_id: "a", category: "food", feedback: 1 },
      { place_id: "b", category: "food", feedback: 1 },
      { place_id: "c", category: "museum", feedback: -1 },
      { place_id: "d", category: "museum", feedback: 1 },
      { place_id: null, category: "transport", feedback: 1 },
    ]);
    expect(t.avoid).toEqual(["c"]);
    expect(t.loved).toEqual(["food"]);
  });
});

import { hsl, rankPhotos, unsplashCredit, unsplashUrl } from "@/lib/unsplash";

describe("unsplash ranking", () => {
  const r = (id: string, color: string, likes: number, width = 4000, height = 2600) =>
    ({ id, width, height, color, likes, alt_description: null, urls: { raw: `https://images.unsplash.com/${id}?ixid=x` }, links: { download_location: "" }, user: { name: "A", links: { html: "https://unsplash.com/@a" } } });
  it("prefers colourful, bright, landscape, liked photos", () => {
    const ranked = rankPhotos([r("grey", "#8c8c8c", 900), r("blue", "#2b7bd9", 300), r("dark", "#0d1a26", 2000), r("portrait", "#2b7bd9", 5000, 2000, 3000)]);
    expect(ranked[0].id).toBe("blue");
    expect(ranked.some((x) => x.id === "portrait")).toBe(false);
  });
  it("reads colour saturation", () => {
    expect(hsl("#808080").s).toBe(0);
    expect(hsl("#2b7bd9").s).toBeGreaterThan(0.5);
  });
  it("builds resized URLs and credits with referral links", () => {
    expect(unsplashUrl("https://images.unsplash.com/p?ixid=x", 960)).toBe("https://images.unsplash.com/p?ixid=x&w=960&q=80&auto=format&fit=crop");
    expect(unsplashCredit({ author: "Jane Doe", authorUrl: "https://unsplash.com/@jane" })).toEqual({
      credit: "Photo: Jane Doe / Unsplash",
      page: "https://unsplash.com/@jane?utm_source=bucketlist&utm_medium=referral",
    });
  });
});
