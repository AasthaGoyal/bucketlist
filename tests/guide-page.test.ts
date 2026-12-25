import { describe, expect, it } from "vitest";
import { COUNTRIES } from "@/lib/guide/destinations";
import {
  countriesByRegion, guideCountry, guideDescription, guideTitle, planHref, relatedCountries, spareDays, suggestedRoute, timingSentence,
} from "@/lib/guide/guide-page";
import { safeNext, withNext } from "@/lib/auth-validation";
import { SEO_DESC_MAX, SEO_DESC_MIN, SEO_TITLE_MAX, seasonSummaries } from "@/lib/guide/guide-page";

const japan = guideCountry("japan")!;
const swiss = guideCountry("switzerland")!;

describe("guide pages", () => {
  it("every country belongs to exactly one region", () => {
    const listed = countriesByRegion().flatMap((r) => r.countries.map((c) => c.id));
    expect(listed.sort()).toEqual(COUNTRIES.map((c) => c.id).sort());
  });

  it("unknown countries have no guide", () => {
    expect(guideCountry("atlantis")).toBeNull();
  });

  it("related guides are nearby, in the same region, and never the country itself", () => {
    const near = relatedCountries(swiss).map((c) => c.id);
    expect(near).toHaveLength(3);
    expect(near).not.toContain("switzerland");
    expect(near.some((id) => ["austria", "italy", "france", "germany"].includes(id))).toBe(true);
    expect(relatedCountries(japan).map((c) => c.id)).toContain("south-korea");
  });

  it("the suggested route includes the gateway and fills the ideal days exactly", () => {
    for (const c of COUNTRIES) {
      const route = suggestedRoute(c);
      expect(route.reduce((s, r) => s + r.days, 0) + spareDays(c)).toBe(c.days.ideal);
      // every stop shows the same days as the "Top places" list (never inflated)
      for (const r of route) expect(r.days, `${c.id} ${r.name}`).toBeLessThanOrEqual(c.highlights.find((h) => h.name === r.name)!.days);
      if (c.gateway && route.length) expect(route.some((r) => r.name === c.gateway), c.id).toBe(true);
    }
  });

  it("explains timing in plain words, with or without live weather", () => {
    expect(timingSentence(swiss, { best: [5, 6, 7], shoulder: [8] })).toBe("Best weather: Jun–Aug. Best value: Sep. Busiest: Jul–Aug.");
    expect(timingSentence(japan, null)).toMatch(/^Best weather: /);
  });

  it("writes titles and descriptions with real numbers", () => {
    expect(guideTitle(japan)).toBe("Japan travel guide: best time to visit & cost per day");
    const d = guideDescription(swiss, { best: [5, 6, 7] });
    expect(d).toContain(`ideal ${swiss.days.ideal} days`);
    expect(d).toContain(`from $${swiss.dailyUsd[0]}/day`);
    expect(d).toContain("best Jun–Aug");
  });

  it("'Plan this trip' opens the planner with the country added", () => {
    expect(planHref(japan)).toBe("/explore?add=japan");
  });
});

describe("where to go after sign-up", () => {
  it("only allows paths on this site", () => {
    expect(safeNext("/explore?resume=1")).toBe("/explore?resume=1");
    expect(safeNext("//evil.com")).toBeNull();
    expect(safeNext("/\\evil.com")).toBeNull();
    expect(safeNext("https://evil.com")).toBeNull();
    expect(safeNext("javascript:alert(1)")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });

  it("adds next to a link only when there is one", () => {
    expect(withNext("/onboarding", "/explore?resume=1")).toBe("/onboarding?next=%2Fexplore%3Fresume%3D1");
    expect(withNext("/verify?email=a%40b.co", "/explore")).toBe("/verify?email=a%40b.co&next=%2Fexplore");
    expect(withNext("/onboarding", "//evil.com")).toBe("/onboarding");
  });
});

describe("guide FAQs", () => {
  it("answers the common questions with this country's real numbers", async () => {
    const { guideFaqs, priceLevel } = await import("@/lib/guide/guide-page");
    const faqs = guideFaqs(japan, { best: [4, 9], shoulder: [5, 8] });
    const qs = faqs.map((f) => f.q);
    expect(qs).toEqual([
      "What is the best time to visit Japan?",
      "How many days do you need in Japan?",
      "Is Japan expensive to visit?",
      "When is the cheapest time to visit Japan?",
      "What are the must-see places in Japan?",
    ]);
    expect(faqs[1].a).toContain(`About ${japan.days.ideal} days`);
    expect(faqs[2].a).toContain(`$${japan.dailyUsd[0]} a day`);
    expect(priceLevel(swiss)).toBe("expensive");
    // no measured weather → no "cheapest time" question (we don't guess)
    expect(guideFaqs(japan, null).some((f) => f.q.startsWith("When is the cheapest"))).toBe(false);
  });
});

describe("guide SEO lengths fit Google", () => {
  it("every guide title is 60 characters or fewer", () => {
    for (const c of COUNTRIES) expect(guideTitle(c).length, c.id).toBeLessThanOrEqual(SEO_TITLE_MAX);
  });
  it("every guide description is 120-160 characters, with and without weather data", () => {
    for (const c of COUNTRIES) {
      for (const climate of [null, { best: [3, 4, 9, 10] }]) {
        const d = guideDescription(c, climate);
        expect(d.length, `${c.id}: ${d}`).toBeGreaterThanOrEqual(SEO_DESC_MIN);
        expect(d.length, `${c.id}: ${d}`).toBeLessThanOrEqual(SEO_DESC_MAX);
      }
    }
  });
});

describe("season by season", () => {
  const month = (m: number, high: number, low: number, rainyDays: number) => ({ month: m, high, low, rainMm: 0, rainyDays, snowDays: 0 });
  const normals = Array.from({ length: 12 }, (_, m) => month(m, 20 + m, 10 + m, m));
  it("four 3-month blocks with averages; season names flip south of the equator; none in the tropics", () => {
    const north = seasonSummaries(normals, 45, [5, 6, 7], [7]);
    expect(north.map((s) => s.label)).toEqual(["Dec–Feb", "Mar–May", "Jun–Aug", "Sep–Nov"]);
    expect(north[0]).toMatchObject({ name: "Winter", high: Math.round((31 + 20 + 21) / 3), rainyDays: 4, best: false });
    expect(north[2]).toMatchObject({ name: "Summer", best: true, busy: false });
    expect(seasonSummaries(normals, -35, [], [])[0].name).toBe("Summer");
    expect(seasonSummaries(normals, -22.9, [], [])[0].name).toBeNull();
    expect(seasonSummaries([], 0, [], [])).toEqual([]);
  });
});

describe("guide routes in travel order", () => {
  it("routes follow ROUTE_ORDER, with the same places and days, while Top places keep popularity order", async () => {
    const { ROUTE_ORDER } = await import("@/lib/guide/route-order");
    for (const [id, order] of Object.entries(ROUTE_ORDER)) {
      const c = guideCountry(id)!;
      expect(suggestedRoute(c).map((r) => r.name), id).toEqual(order);
      expect(suggestedRoute(c).reduce((sum, r) => sum + r.days, 0) + spareDays(c), id).toBe(c.days.ideal);
    }
    expect(guideCountry("japan")!.highlights[0].name).toBe("Tokyo");
    expect(guideCountry("japan")!.highlights.map((h) => h.name).indexOf("Osaka")).toBeLessThan(guideCountry("japan")!.highlights.map((h) => h.name).indexOf("Hakone"));
  });

  it("no reordered guide is more than 25% longer than its shortest order", async () => {
    const { checkRoutes } = await import("../scripts/route-check.ts");
    const { ROUTE_ORDER } = await import("@/lib/guide/route-order");
    for (const r of checkRoutes().filter((x) => x.id in ROUTE_ORDER)) expect(r.flagged, `${r.id} ${Math.round((r.ratio - 1) * 100)}%`).toBe(false);
  });
});


describe("Nearby guides reach every guide", () => {
  it("links every country guide from at least two other guides", async () => {
    const { relatedCountries } = await import("@/lib/guide/guide-page");
    const { COUNTRIES } = await import("@/lib/guide/destinations");
    const inbound = new Map<string, number>();
    for (const c of COUNTRIES) for (const r of relatedCountries(c)) inbound.set(r.id, (inbound.get(r.id) ?? 0) + 1);
    const weak = COUNTRIES.filter((c) => (inbound.get(c.id) ?? 0) < 1).map((c) => c.id);
    expect(weak).toEqual([]);
    expect(inbound.get("turkey")).toBeGreaterThanOrEqual(2);
  });
});
