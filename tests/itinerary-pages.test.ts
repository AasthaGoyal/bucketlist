import { describe, expect, it } from "vitest";
import { COUNTRIES } from "@/lib/guide/destinations";
import {
  ITINERARY_COUNTRY_IDS, allItineraryPages, itineraryDescription, itineraryFaqs, itineraryLengths, itineraryTitle, parseItinerarySlug, planItinerary, routeSentence,
} from "@/lib/guide/itineraries";
import { ITINERARY_INTROS } from "@/lib/guide/itinerary-intros";
import { CITY_COUNTRY_IDS, cityArrival, cityBySlug, cityDescription, citySlug, cityTitle } from "@/lib/guide/cities";
import { localTip } from "@/lib/guide/local-tips";
import { legBetween, nzIsland } from "@/lib/transport";
import { SEO_DESC_MAX, SEO_DESC_MIN, SEO_TITLE_MAX } from "@/lib/guide/guide-page";

const get = (id: string) => COUNTRIES.find((c) => c.id === id)!;
const names = (id: string, n: number) => planItinerary(get(id), n).stops.map((s) => s.place.name);

describe("itinerary pages", () => {
  it("10 countries, up to 3 searched lengths each, inside each country's min–max", () => {
    expect(ITINERARY_COUNTRY_IDS).toHaveLength(10);
    for (const id of ITINERARY_COUNTRY_IDS) {
      const c = get(id);
      const lengths = itineraryLengths(c);
      expect(lengths.length, id).toBeGreaterThan(0);
      expect(lengths.length).toBeLessThanOrEqual(3);
      for (const n of lengths) expect(n >= c.days.min && n <= c.days.max, `${id} ${n}`).toBe(true);
    }
    expect(itineraryLengths(get("japan"))).toEqual([7, 10, 14]);
    expect(itineraryLengths(get("canada"))).toEqual([]);
  });

  it("only real lengths resolve", () => {
    expect(parseItinerarySlug(get("japan"), "10-day-itinerary")).toBe(10);
    expect(parseItinerarySlug(get("japan"), "11-day-itinerary")).toBeNull();
    expect(parseItinerarySlug(get("japan"), "kyoto")).toBeNull();
  });

  it("every plan uses exactly its days, starts at the gateway, never repeats a place", () => {
    for (const { country, days } of allItineraryPages()) {
      const p = planItinerary(country, days);
      expect(p.stops.reduce((s, x) => s + x.days, 0), `${country.id} ${days}`).toBe(days);
      expect(p.stops[0].place.name).toBe(country.gateway);
      expect(new Set(p.stops.map((s) => s.place.name)).size).toBe(p.stops.length);
      expect(p.stops.at(-1)!.lastDay).toBe(days);
      expect(p.totals[0]).toBeLessThan(p.totals[1]);
    }
  });

  it("short side trips sit next to their base, not after a detour", () => {
    expect(names("new-zealand", 7)).toEqual(["Auckland", "Queenstown", "Milford Sound"]);
    const pt = names("portugal", 7);
    expect(pt.indexOf("Sintra")).toBe(pt.indexOf("Lisbon") + 1);
    const ch = names("switzerland", 7);
    expect(ch.indexOf("Lauterbrunnen")).toBe(ch.indexOf("Interlaken") + 1);
  });

  it("titles and descriptions fit Google, and every country has its own intro", () => {
    for (const { country, days } of allItineraryPages()) {
      expect(itineraryTitle(country, days).length).toBeLessThanOrEqual(SEO_TITLE_MAX);
      for (const climate of [null, { best: [3, 4, 9, 10] }]) {
        const d = itineraryDescription(planItinerary(country, days), climate);
        expect(d.length, d).toBeGreaterThanOrEqual(SEO_DESC_MIN);
        expect(d.length, d).toBeLessThanOrEqual(SEO_DESC_MAX);
      }
      expect(ITINERARY_INTROS[country.id], country.id).toBeTruthy();
    }
    expect(new Set(Object.values(ITINERARY_INTROS)).size).toBe(10);
  });

  it("route sentence and FAQ come from the plan", () => {
    const p = planItinerary(get("japan"), 7);
    expect(routeSentence(p)).toBe("In 7 days this route covers Tokyo and Kyoto. With more time you could add Osaka, Hakone and Nara.");
    const faqs = itineraryFaqs(p, null);
    expect(faqs[0].q).toBe("Is 7 days enough for Japan?");
    expect(faqs[1].a).toContain(`$${p.totals[0]}`);
  });
});

describe("city pages", () => {
  it("Japan, Italy and New Zealand only, one page per guide place", () => {
    expect(CITY_COUNTRY_IDS).toEqual(["japan", "italy", "new-zealand"]);
    expect(cityBySlug(get("japan"), "kyoto")?.name).toBe("Kyoto");
    expect(cityBySlug(get("new-zealand"), "bay-of-islands")?.name).toBe("Bay of Islands");
    expect(cityBySlug(get("france"), "paris")).toBeNull();
    expect(citySlug("Reykjavík")).toBe("reykjavik");
  });

  it("titles and descriptions fit Google", () => {
    for (const c of COUNTRIES.filter((x) => CITY_COUNTRY_IDS.includes(x.id)))
      for (const h of c.highlights) {
        expect(cityTitle(c, h).length, h.name).toBeLessThanOrEqual(SEO_TITLE_MAX);
        const d = cityDescription(c, h, { best: [2, 3, 10] });
        expect(d.length, d).toBeGreaterThanOrEqual(SEO_DESC_MIN);
        expect(d.length, d).toBeLessThanOrEqual(SEO_DESC_MAX);
      }
  });

  it("arrive from the nearest place already on the route", () => {
    expect(cityArrival(get("italy"), cityBySlug(get("italy"), "florence")!)?.from.name).toBe("Rome");
    expect(cityArrival(get("japan"), cityBySlug(get("japan"), "tokyo")!)).toBeNull(); // the gateway
  });

  it("NZ tips stay hidden until Aastha fills them in", () => {
    expect(localTip("new-zealand", "queenstown")).toBeNull();
  });
});

describe("Cook Strait", () => {
  it("knows the islands", () => {
    expect(nzIsland({ iso2: "NZ", lat: -41.287, lng: 174.776 })).toBe("north"); // Wellington
    expect(nzIsland({ iso2: "NZ", lat: -40.912, lng: 172.97 })).toBe("south"); // Abel Tasman
    expect(nzIsland({ iso2: "AU", lat: -33.9, lng: 151.2 })).toBeNull();
  });
  it("never suggests driving between the islands", () => {
    const leg = legBetween({ name: "Wellington", lat: -41.287, lng: 174.776, iso2: "NZ" }, { name: "Abel Tasman", lat: -40.912, lng: 172.97, iso2: "NZ" });
    expect(leg.options.map((o) => o.kind).sort()).toEqual(["ferry", "flight"]);
  });
});
