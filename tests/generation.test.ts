import { describe, expect, it } from "vitest";
import { CACHE_TTL_MS, cacheKey, cached, isFresh } from "@/lib/places-cache";
import { runPool, themeForDay } from "@/lib/itinerary";
import type { TripStopRow } from "@/lib/schemas";

describe("places cache", () => {
  it("normalises queries so near-identical searches share a cache entry", () => {
    expect(cacheKey("  Rooftop   Bars in LISBON ", 10)).toBe(cacheKey("rooftop bars in lisbon", 10));
    expect(cacheKey("Zürich cafés", 10)).toBe(cacheKey("zurich cafes", 10));
    expect(cacheKey("x", 6)).not.toBe(cacheKey("x", 10));
  });
  it("treats entries older than 7 days as stale", () => {
    const now = Date.now();
    expect(isFresh(now - 1000, now)).toBe(true);
    expect(isFresh(now - CACHE_TTL_MS - 1, now)).toBe(false);
  });
  it("only calls the live search once for repeat queries", async () => {
    let calls = 0;
    const load = async () => ++calls;
    const key = cacheKey(`unique ${Math.random()}`, 10);
    expect(await cached(key, load)).toBe(1);
    expect(await cached(key, load)).toBe(1);
    expect(calls).toBe(1);
  });
});

describe("parallel stop builds", () => {
  it("runs at most N at once and keeps result order", async () => {
    let running = 0;
    let peak = 0;
    const res = await runPool([30, 10, 20, 5, 15], 3, async (ms, i) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, ms));
      running--;
      return i;
    });
    expect(res).toEqual([0, 1, 2, 3, 4]);
    expect(peak).toBe(3);
  });

  it("reads day titles from the stop that owns the day", () => {
    const stop = (id: string, position: number, days: number, themes: { day_index: number; theme: string; neighborhood: string }[]): TripStopRow => ({
      id, trip_id: "t", position, place_name: id, country_name: null, country_code: null, flag: null, lat: null, lng: null, days, budget: null, day_themes: themes,
    });
    const stops = [stop("paris", 0, 2, [{ day_index: 1, theme: "Montmartre day", neighborhood: "18e" }]), stop("rome", 1, 2, [{ day_index: 2, theme: "Ancient Rome", neighborhood: "Centro" }])];
    expect(themeForDay({ day_themes: [] }, stops, 1)?.theme).toBe("Montmartre day");
    expect(themeForDay({ day_themes: [] }, stops, 2)?.theme).toBe("Ancient Rome");
    expect(themeForDay({ day_themes: [{ day_index: 0, theme: "Old trip", neighborhood: "" }] }, [], 0)?.theme).toBe("Old trip");
  });
});
