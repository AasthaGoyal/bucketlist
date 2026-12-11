import { describe, expect, it } from "vitest";
import { CITY_DAY_PLANS, dayPlanBySlug, dayPlanPath } from "@/lib/guide/city-day-plans";
import { guideCountry, SEO_DESC_MAX, SEO_DESC_MIN, SEO_TITLE_MAX } from "@/lib/guide/guide-page";
import { parseItinerarySlug } from "@/lib/guide/itineraries";
import { getGuide } from "@/lib/guide/search";
import { allowedProductUrl } from "@/lib/affiliates";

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
      expect(p.sources.length > 0 || !!p.checkedNote).toBe(true);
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

  it("Tokyo: page, titles and the brief's partner links", () => {
    const p = dayPlanBySlug("japan", "tokyo-3-day-itinerary")!;
    expect(p).not.toBeNull();
    expect(dayPlanPath(p)).toBe("/guides/japan/tokyo-3-day-itinerary");
    expect(parseItinerarySlug(guideCountry("japan")!, "tokyo-3-day-itinerary")).toBeNull();
    expect(p.h1).toBe("3 Days in Tokyo: The Smartest First-Timer Itinerary (One Side of the City per Day)");
    expect(p.ctaLabel).toBe("Copy this itinerary into my planner");
    expect(p.checkedNote).toBe("Prices and hours checked December 2026; check before you go.");
    // Klook next to Shibuya Sky, teamLab and Tokyo Tower only
    expect(p.plan.flatMap((d) => d.stops.filter((s) => s.book).map((s) => s.name))).toEqual(["Shibuya Sky at sunset", "teamLab Planets Toyosu", "Tokyo Tower Main Deck"]);
    // the user's short links pass /api/out's allow-list
    expect(allowedProductUrl("klook", p.links!.tours!.url)).toBe("https://klook.tpk.lv/zIQ7t0iw");
    expect(allowedProductUrl("airalo", p.links!.esim!.url)).toBe("https://airalo.tpk.lv/9KEpeEFo");
    expect(allowedProductUrl("klook", "https://evil.example/zIQ7t0iw")).toBeNull();
    expect(allowedProductUrl("klook", "https://airalo.tpk.lv/9KEpeEFo")).toBeNull();
  });

  it("Tokyo uses only the brief's numbers", () => {
    const p = dayPlanBySlug("japan", "tokyo-3-day-itinerary")!;
    const text = [p.intro, p.ticketBudget ?? "", ...p.plan.flatMap((d) => [d.area, ...d.stops.map((s) => s.what)]), ...p.tips.map((t) => t.what), ...p.faqs.map((f) => f.a)].join(" ");
    const numbers = new Set((text.replace(/Day [123]\b/g, "").replace(/3-day/g, "").match(/\d[\d:,–.]*/g) ?? []).map((n) => n.replace(/[.,]$/, "")));
    const brief = ["6:00–17:00", "6:30", "250", "90", "1954", "1,000–2,000", "4", "500", "229", "2,700", "15:00", "3,400", "300", "9:00–14:00", "4,000", "1,500", "22:30", "8,000–9,000", "2,580", "41", "500–600", "30–40", "28"];
    expect([...numbers].filter((n) => !brief.includes(n))).toEqual([]);
  });
});
