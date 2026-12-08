import { describe, expect, it } from "vitest";
import { CITY_DAY_PLANS, dayPlanBySlug, dayPlanPath } from "@/lib/guide/city-day-plans";
import { guideCountry, SEO_DESC_MAX, SEO_DESC_MIN, SEO_TITLE_MAX } from "@/lib/guide/guide-page";
import { parseItinerarySlug } from "@/lib/guide/itineraries";
import { getGuide } from "@/lib/guide/search";

describe("city day plans", () => {
  it("Seoul 3 days lives at /guides/south-korea/seoul-3-day-itinerary", () => {
    const p = dayPlanBySlug("south-korea", "seoul-3-day-itinerary");
    expect(p).not.toBeNull();
    expect(dayPlanPath(p!)).toBe("/guides/south-korea/seoul-3-day-itinerary");
    // doesn't clash with the country itinerary slugs
    expect(parseItinerarySlug(guideCountry("south-korea")!, "seoul-3-day-itinerary")).toBeNull();
  });

  for (const p of CITY_DAY_PLANS) {
    it(`${p.city} ${p.days} days: valid data and SEO lengths`, () => {
      const c = guideCountry(p.countryId);
      expect(c).not.toBeNull();
      expect(c!.highlights.some((h) => h.name === p.city)).toBe(true);
      expect(getGuide(`${p.countryId}/${p.city.toLowerCase()}`)).not.toBeNull(); // planner link works
      expect(p.plan).toHaveLength(p.days);
      expect(p.title.length).toBeLessThanOrEqual(SEO_TITLE_MAX);
      expect(p.description.length).toBeGreaterThanOrEqual(SEO_DESC_MIN);
      expect(p.description.length).toBeLessThanOrEqual(SEO_DESC_MAX);
      expect(p.sources.length).toBeGreaterThan(0);
    });
  }

  it("Seoul follows the video's route in order", () => {
    const p = dayPlanBySlug("south-korea", "seoul-3-day-itinerary")!;
    expect(p.plan.map((d) => d.stops.map((s) => s.name))).toEqual([
      ["Gyeongbokgung Palace", "Royal guard changing ceremony", "Bukchon Hanok Village", "Insadong & Ikseon-dong", "Cheonggyecheon Stream to Gwangjang Market"],
      ["Dongdaemun Design Plaza (DDP)", "Myeongdong", "Namsan & N Seoul Tower"],
      ["Yeonnam-dong & Gyeongui Line Forest Park", "Hongdae", "Yeouido Hangang Park", "Banpo Bridge Moonlight Rainbow Fountain"],
    ]);
  });

  it("Seoul uses only the brief's facts: no numbers except the guard ceremony times", () => {
    const p = dayPlanBySlug("south-korea", "seoul-3-day-itinerary")!;
    const text = [p.intro, ...p.plan.flatMap((d) => [d.area, ...d.stops.map((s) => s.what)]), ...p.tips.map((t) => t.what), ...p.faqs.map((f) => f.a)].join(" ");
    const numbers = text.replace(/Day [123]\b/g, "").replace(/3-day/g, "").match(/\d[\d:]*/g) ?? [];
    expect([...new Set(numbers)].sort()).toEqual(["10:00", "14:00"]);
  });

  it("Seoul's title and H1 match the brief", () => {
    const p = dayPlanBySlug("south-korea", "seoul-3-day-itinerary")!;
    expect(p.title).toBe("3 Days in Seoul Itinerary: The Route That Never Backtracks");
    expect(p.h1).toBe("3 Days in Seoul: A First-Timer's Itinerary");
  });
});
