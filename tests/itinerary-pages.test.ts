import { describe, expect, it } from "vitest";
import { COUNTRIES } from "@/lib/guide/destinations";
import {
  monthsInWords,
  ITINERARY_COUNTRY_IDS, allItineraryPages, longestLegMin, itineraryDescription, itineraryFaqs, itineraryLengths, itineraryTitle, parseItinerarySlug, planItinerary, routeSentence,
} from "@/lib/guide/itineraries";
import { ITINERARY_INTROS } from "@/lib/guide/itinerary-intros";
import { PAGE_OVERRIDES, STOP_NOTES } from "@/lib/guide/itinerary-extras";
import { CITY_COUNTRY_IDS, cityArrival, cityBySlug, cityDescription, citySlug, cityTitle } from "@/lib/guide/cities";
import { localTip } from "@/lib/guide/local-tips";
import { isStation, legBetween, nzIsland } from "@/lib/transport";
import { SCENIC_ROUTES } from "@/lib/guide/scenic-routes";
import { SEO_DESC_MAX, SEO_DESC_MIN, SEO_TITLE_MAX } from "@/lib/guide/guide-page";

const get = (id: string) => COUNTRIES.find((c) => c.id === id)!;
const names = (id: string, n: number) => planItinerary(get(id), n).stops.map((s) => s.place.name);

describe("itinerary pages", () => {
  it("FAQ months are written in full, joined with 'and', with the right verb", () => {
    expect(monthsInWords([4, 9])).toBe("May and October");
    expect(monthsInWords([3, 4, 10])).toBe("April, May and November");
    expect(monthsInWords([11, 0, 1])).toBe("December, January and February");
    expect(monthsInWords([6])).toBe("July");
    for (const { country, days } of allItineraryPages()) {
      const when = itineraryFaqs(planItinerary(country, days), { best: [4, 9], shoulder: [] }).find((f) => f.q.startsWith("When is"))!;
      expect(when.a, `${country.id} ${days}`).toMatch(/^May and October have the most comfortable weather/);
      expect(when.a).not.toMatch(/[A-Z][a-z]{2}[–,]/);
      expect(when.a).not.toMatch(/months? (has|is)\b|[a-z]+ and [A-Z][a-z]+ (is|has) /);
    }
  });

  it("New Zealand pages sleep in Te Anau for Milford Sound and finish back in Queenstown (DOC: 4 h 30 each way)", () => {
    for (const n of itineraryLengths(get("new-zealand"))) {
      const p = planItinerary(get("new-zealand"), n);
      const [milford, back] = p.stops.slice(-2);
      expect(milford.label).toBe("Te Anau and Milford Sound");
      expect(milford.stayAt?.name).toBe("Te Anau");
      expect(milford.arrival?.from).toBe("Queenstown");
      expect(back.place.name).toBe("Queenstown");
      expect(back.returning).toBe(true);
      expect(back.arrival?.from).toBe("Te Anau");
      // no long estimated road legs; checked ones (Bay of Islands → Coromandel, 4 h 50 by car) may be longer
      expect(p.stops.every((s) => !s.arrival || s.arrival.durationMin < 270 || s.arrival.kind === "flight" || !!s.arrival.verified), `NZ ${n}`).toBe(true);
    }
    const p10 = planItinerary(get("new-zealand"), 10);
    expect(p10.stops.map((s) => [s.label ?? s.place.name, s.firstDay, s.lastDay])).toEqual([
      ["Auckland", 1, 2], ["Rotorua", 3, 4], ["Wellington", 5, 6], ["Queenstown", 7, 8], ["Te Anau and Milford Sound", 9, 9], ["Back to Queenstown", 10, 10],
    ]);
    expect(routeSentence(p10)).not.toMatch(/Queenstown.*Queenstown/);
  });

  it("Italy 10 starts on the Amalfi Coast (fly into Naples) and France 10 skips Mont-Saint-Michel, so no day has 5–6 hours of travel", () => {
    const it10 = planItinerary(get("italy"), 10);
    expect(it10.stops.map((s) => [s.place.name, s.days])).toEqual([["Amalfi Coast", 3], ["Rome", 3], ["Florence", 2], ["Venice", 2]]);
    expect(it10.openJaw).toEqual({ start: "Amalfi Coast", flyInto: "Naples", flyHomeFrom: "Venice" });
    const fr10 = planItinerary(get("france"), 10);
    expect(fr10.stops.map((s) => [s.place.name, s.days])).toEqual([["Paris", 4], ["Lyon", 2], ["Provence", 2], ["Nice", 2]]);
    for (const p of [it10, fr10]) expect(longestLegMin(p.stops)).toBeLessThanOrEqual(210);
  });

  it("no leg uses a named train unless both stops are on its line", () => {
    for (const { country, days } of allItineraryPages()) {
      for (const s of planItinerary(country, days).stops) {
        if (s.arrival?.kind !== "scenic") continue;
        const route = SCENIC_ROUTES.find((r) => r.id === s.arrival!.routeId)!;
        for (const end of [s.arrival.from, s.stayAt?.name ?? s.place.name]) {
          expect(route.stations.some((st) => isStation(st, { name: end })), `${country.id} ${days}: ${end} on ${route.name}`).toBe(true);
        }
      }
    }
    const nara = planItinerary(get("japan"), 14).stops.find((s) => s.place.name === "Nara")!;
    expect(nara.arrival!.title).not.toMatch(/Shinkansen/);
    expect(nara.arrival!.verified).toBeTruthy();
  });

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

  it("every plan uses exactly its days, starts at the gateway (or its open-jaw start), only repeats a place to fly home from it", () => {
    for (const { country, days } of allItineraryPages()) {
      const p = planItinerary(country, days);
      expect(p.stops.reduce((s, x) => s + x.days, 0), `${country.id} ${days}`).toBe(days);
      expect(p.stops[0].place.name).toBe(p.openJaw?.start ?? country.gateway);
      const visits = p.stops.filter((s) => !s.returning);
      expect(new Set(visits.map((s) => s.place.name)).size).toBe(visits.length);
      for (const s of p.stops.filter((x) => x.returning)) expect(s, `${country.id} ${days}`).toBe(p.stops.at(-1));
      expect(p.stops.at(-1)!.lastDay).toBe(days);
      expect(p.totals[0]).toBeLessThan(p.totals[1]);
    }
  });

  it("short side trips sit next to their base, not after a detour", () => {
    const ch7 = names("switzerland", 5);
    expect(ch7.indexOf("Lauterbrunnen")).toBe(ch7.indexOf("Interlaken") + 1);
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
    expect(routeSentence(p)).toBe("This 7-day Japan itinerary covers Tokyo and Kyoto. With more time you could add Osaka, Hakone and Nara.");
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

describe("itinerary fixes from the Dec 2026 report", () => {
  it("Portugal 10 days starts in Porto and ends in the Algarve, all by train, no leg over 5 h", () => {
    const p = planItinerary(get("portugal"), 10);
    expect(p.stops.map((s) => s.place.name)).toEqual(["Porto", "Lisbon", "Sintra", "Algarve"]);
    expect(p.openJaw).toEqual({ start: "Porto", flyHomeFrom: "Faro" });
    expect(longestLegMin(p.stops)).toBeLessThanOrEqual(300);
    expect(p.stops.slice(1).every((s) => ["train", "highspeed"].includes(s.arrival!.kind))).toBe(true);
  });
  it("Vietnam itineraries skip the Sapa detour and keep every leg under 6 h", () => {
    for (const n of itineraryLengths(get("vietnam"))) {
      const p = planItinerary(get("vietnam"), n);
      expect(p.stops.map((s) => s.place.name)).not.toContain("Sapa");
      expect(longestLegMin(p.stops)).toBeLessThanOrEqual(360);
    }
  });
  it("shorter Portugal trips still start in Lisbon", () => {
    expect(names("portugal", 5)[0]).toBe("Lisbon");
    expect(planItinerary(get("portugal"), 7).openJaw).toBeNull();
  });
  it("checked timetable times replace the formula (Lisbon–Porto by train, Greek fast ferries)", () => {
    const lp = legBetween({ name: "Lisbon", lat: 38.722, lng: -9.139, iso2: "PT" }, { name: "Porto", lat: 41.158, lng: -8.629, iso2: "PT" });
    expect(lp.options[0]).toMatchObject({ kind: "highspeed", durationMin: 180 });
    expect(lp.options.some((o) => o.kind === "bus")).toBe(false);
    const ms = legBetween({ name: "Mykonos", lat: 37.446, lng: 25.329, iso2: "GR" }, { name: "Santorini", lat: 36.393, lng: 25.461, iso2: "GR" });
    expect(ms.options[0].durationMin).toBeLessThanOrEqual(150);
  });
  it("Portugal 10-day title and description fit and keep the searched words", () => {
    const t = itineraryTitle(get("portugal"), 10);
    expect(t.length).toBeLessThanOrEqual(SEO_TITLE_MAX);
    expect(t).toMatch(/Lisbon/);
    expect(t).toMatch(/Portugal/);
    expect(t).toMatch(/10-day/i);
    const d = itineraryDescription(planItinerary(get("portugal"), 10), { best: [3, 4, 5, 8, 9] });
    expect(d.length).toBeGreaterThanOrEqual(SEO_DESC_MIN);
    expect(d.length).toBeLessThanOrEqual(SEO_DESC_MAX);
  });
  it("every stop note has a source and 2–4 sentences", () => {
    for (const [k, n] of Object.entries(STOP_NOTES)) {
      expect(n.sources.length, k).toBeGreaterThan(0);
      const sentences = n.text.split(/(?<=[.!?])\s+(?=[A-Z])/).length;
      expect(sentences, k).toBeGreaterThanOrEqual(2);
      expect(sentences, k).toBeLessThanOrEqual(4);
      const [country, place] = k.split("/");
      expect(get(country).highlights.some((h) => h.name === place), k).toBe(true);
    }
  });
});

describe("expanded pages from the 20 Dec 2026 report", () => {
  const pages = [["new-zealand", 10], ["greece", 7], ["japan", 14]] as const;

  it("have a paragraph for every stop, sourced tips and their own sources line", () => {
    for (const [id, n] of pages) {
      const o = PAGE_OVERRIDES[`${id}/${n}`]!;
      const plan = planItinerary(get(id), n);
      for (const s of plan.stops.filter((x) => !x.returning)) expect(o.stopText?.[s.label ?? s.place.name], `${id} ${n} ${s.label ?? s.place.name}`).toBeTruthy();
      expect(o.intro).toBeTruthy();
      expect(o.sources?.length).toBeGreaterThan(0);
      for (const t of o.goodToKnow ?? []) {
        expect(t.sources.length, t.place).toBeGreaterThan(0);
        // researched tips: never credited to Aastha or written as first-hand experience
        expect(t.text).not.toMatch(/Aastha|\bI\b|\bwe\b|\bmy\b|\bour\b/i);
      }
    }
  });

  it("New Zealand 10 has one licensed photo per stop, with alt text and size", () => {
    const o = PAGE_OVERRIDES["new-zealand/10"]!;
    const plan = planItinerary(get("new-zealand"), 10);
    for (const s of plan.stops.filter((x) => !x.returning)) {
      const p = o.photos?.[s.label ?? s.place.name];
      expect(p, s.label ?? s.place.name).toBeTruthy();
      expect(p!.raw).toMatch(/^https:\/\/images\.unsplash\.com\//);
      expect(p!.alt.length).toBeGreaterThan(20);
      expect(p!.width).toBeGreaterThan(0);
    }
    expect(PAGE_OVERRIDES["greece/7"]?.photos).toBeUndefined();
    expect(PAGE_OVERRIDES["japan/14"]?.photos).toBeUndefined();
  });

  it("Japan 14 follows the new day plan", () => {
    expect(planItinerary(get("japan"), 14).stops.map((s) => [s.label ?? s.place.name, s.firstDay, s.lastDay])).toEqual([
      ["Tokyo", 1, 4], ["Hakone", 5, 5], ["Kyoto", 6, 9], ["Nara", 10, 10], ["Osaka", 11, 12], ["Hiroshima and Miyajima", 13, 14],
    ]);
  });
});
