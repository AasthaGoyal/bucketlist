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
      ["Gyeongbokgung Palace", "Bukchon Hanok Village", "Insadong & Ikseon-dong", "Cheonggyecheon stream to Gwangjang Market"],
      ["Dongdaemun Design Plaza", "Myeongdong", "Namsan & N Seoul Tower"],
      ["Yeonnam-dong & Gyeongui Line Forest Park", "Hongdae", "Yeouido Hangang Park", "Banpo Bridge Moonlight Rainbow Fountain"],
    ]);
  });
});
