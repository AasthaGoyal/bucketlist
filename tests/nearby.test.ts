import { describe, expect, it } from "vitest";
import { buildItinerary, ideasFrom } from "@/lib/ai/rules";
import { reachable } from "@/lib/ai/shared";
import { fixLongHops, hopMinutes, kindOfCategory, longestHop, MAX_HOP_MIN, medianCentre, stopCentre } from "@/lib/ai/nearby";
import type { Profile } from "@/lib/schemas";
import { LJUBLJANA, NICE, ljubljanaFound, niceFound, vp } from "./fixtures/ljubljana-places";

const profile: Profile = { traveler_types: ["culture"], interests: ["history", "museums", "beaches"], pace: "balanced", budget_style: "mid" };
const trip = (destination: string, centre: { lat: number; lng: number } | null, days = 3) => ({ destination, days, budget: 1, budget_known: false, currency: "NZD", centre });

/** Each planned stop with its coordinates and position, as the route would save it. */
function planned(found: ReturnType<typeof ljubljanaFound>, centre: { lat: number; lng: number } | null, days = 3) {
  const { itinerary, places } = buildItinerary(profile, trip("x", centre, days), found);
  const rows = itinerary.days.flatMap((d) => d.activities.map((a, i) => ({ ...places.get(a.place_id)!, day_index: d.day_index, sort_order: (i + 1) * 10, title: a.title })));
  return { rows, places };
}

describe("days stay close to their stop", () => {
  it("never plans a place 2 hours away; it goes to More places as a day trip with the travel time", () => {
    const { rows, places } = planned(ljubljanaFound(), LJUBLJANA);
    const names = rows.map((r) => r.title);
    expect(names).not.toContain("Svetilnik Beach Izola");
    expect(names).not.toContain("Portorož Beach Central");
    expect(names).not.toContain("Ondori Street Food");
    expect(longestHop(rows)).toBeLessThanOrEqual(MAX_HOP_MIN);

    const ideas = ideasFrom(places, new Set(rows.map((r) => r.place_id)), 15, LJUBLJANA);
    const izola = ideas.find((i) => i.name === "Svetilnik Beach Izola")!;
    expect(izola.day_trip_min).toBeGreaterThan(90);
    expect(izola.food_near?.name).toBe("Ondori Street Food"); // lunch suggested near the day trip
    expect(ideas.find((i) => i.name === "Tivoli Park")?.day_trip_min ?? null).toBeNull(); // nearby ideas aren't day trips
    // day trips come after the nearby ideas
    expect(ideas.findIndex((i) => i.day_trip_min != null)).toBeGreaterThan(ideas.findIndex((i) => i.day_trip_min == null));
  });

  it("fills a beach interest with nearby places when every beach is out of reach", () => {
    const { rows } = planned(ljubljanaFound(), LJUBLJANA);
    expect(rows.filter((r) => r.type === "beach")).toHaveLength(0);
    expect(rows.length).toBeGreaterThanOrEqual(9); // days are still full
  });

  it("works without a stored centre: the median of fetched places isn't dragged to the coast", () => {
    const c = medianCentre(ljubljanaFound().map((f) => f.place))!;
    expect(Math.abs(c.lat - LJUBLJANA.lat)).toBeLessThan(0.05);
    const { rows } = planned(ljubljanaFound(), null);
    expect(longestHop(rows)).toBeLessThanOrEqual(MAX_HOP_MIN);
  });

  it("ignores a rough stored centre: Tokyo's sat 12 km west, which made Sensō-ji a 'day trip' (21 Dec run)", () => {
    const P = (name: string, lat: number, lng: number) => ({ interest: "sights", place: vp(name, "tourist_attraction", lat, lng) });
    const found = [
      P("Sensō-ji", 35.7148, 139.7967), P("Tokyo National Museum", 35.7188, 139.7765), P("Tokyo Tower", 35.6586, 139.7454),
      P("Meiji Jingu", 35.6764, 139.6993), P("Shinjuku Gyoen", 35.6852, 139.71), P("teamLab Planets", 35.6492, 139.7898),
      P("Odaiba Marine Park", 35.6298, 139.7745), P("Rikugien", 35.7333, 139.7466), P("Ginza", 35.6717, 139.765),
    ];
    const roughStored = { lat: 35.676, lng: 139.65 };
    const { itinerary, places } = buildItinerary(profile, trip("Tokyo", roughStored, 4), found);
    const used = new Set(itinerary.days.flatMap((d) => d.activities.map((a) => a.place_id)));
    const ideas = ideasFrom(places, used, 15, stopCentre([...places.values()], roughStored));
    expect(ideas.filter((i) => i.day_trip_min != null).map((i) => i.name)).toEqual([]);
  });

  it("keeps a coastal city's own beaches", () => {
    const { rows } = planned(niceFound(), NICE, 2);
    expect(rows.map((r) => r.title)).toContain("Castel Plage");
  });

  it("covers every searched interest: beaches replace a repeated museum (real Nice data, 21 Dec)", () => {
    const P = (name: string, type: string, interest: string, lat: number, lng: number, reviews: number) => ({ interest, place: vp(name, type, lat, lng, { review_count: reviews, rating: 4.7 }) });
    const found = [
      P("Café de Turin", "cafe", "breakfast", 43.7006, 7.2795, 3000), P("Marinette", "cafe", "breakfast", 43.70, 7.27, 900), P("Le Kawa", "cafe", "breakfast", 43.705, 7.26, 900),
      P("Chez Pipo", "restaurant", "street food", 43.6995, 7.287, 6860), P("Khmer Street Food", "restaurant", "street food", 43.70, 7.25, 251), P("NÂGA", "restaurant", "street food", 43.68, 7.22, 1219),
      P("Deli Banh Mi", "restaurant", "street food", 43.71, 7.26, 800), P("Focà", "restaurant", "street food", 43.70, 7.27, 900), P("Le Galet", "restaurant", "beaches", 43.6947, 7.266, 4584),
      P("Colline du Château", "park", "history", 43.6952, 7.2808, 26095), P("Bellanda Tower", "tourist_attraction", "history", 43.6955, 7.28, 996),
      P("Musée de l'illusion", "museum", "museums", 43.698, 7.27, 5000), P("Asian Arts Museum", "museum", "museums", 43.6656, 7.2127, 1855), P("Matisse Museum", "museum", "museums", 43.7195, 7.276, 3000),
      P("Basilique Notre-Dame", "church", "architecture", 43.703, 7.265, 4000), P("Promenade du Paillon", "park", "neighbourhoods", 43.70, 7.275, 9000),
      P("Plage de Passable", "tourist_attraction", "beaches", 43.6933, 7.3253, 3200), P("Plage de Carras", "beach", "beaches", 43.6945, 7.2655, 534),
      P("Ponchettes Public Beach", "beach", "beaches", 43.6948, 7.2755, 570), P("L'instant Spa", "spa", "wellness", 43.72, 7.25, 941), P("Ban Thai Spa", "spa", "wellness", 43.67, 7.21, 400),
    ];
    const { itinerary } = buildItinerary(profile, trip("Nice", NICE), found);
    const titles = itinerary.days.flatMap((d) => d.activities.map((a) => a.title));
    expect(titles.some((t) => /plage|beach/i.test(t) && t !== "Le Galet")).toBe(true);
  });

  it("gives the beaches a turn even when museums and landmarks have far more reviews (Nice, 21 Dec run)", () => {
    const big = { review_count: 40000, rating: 4.7 };
    const found = [
      ...niceFound(),
      ...Array.from({ length: 14 }, (_, i) => `Big sight ${i + 1}`).map((n, i) => ({
        interest: i % 2 ? "museums" : "sights",
        place: vp(n, i % 2 ? "museum" : "tourist_attraction", 43.70 + i * 0.002, 7.27, big),
      })),
    ];
    const { itinerary } = buildItinerary(profile, trip("Nice", NICE), found);
    const titles = itinerary.days.flatMap((d) => d.activities.map((a) => a.title));
    expect(titles.some((t) => /plage/i.test(t))).toBe(true);
  });

  it("only offers the AI planners places within reach", async () => {
    const map = new Map(ljubljanaFound().map((f) => [f.place.place_id, f.place]));
    const names = [...(await reachable(map, { centre: LJUBLJANA })).values()].map((p) => p.name);
    expect(names).toContain("Ljubljana Castle");
    expect(names).not.toContain("Portorož Beach Central");
  });
});

describe("final check: no hop over an hour", () => {
  const castle = vp("Castle", "castle", 46.0489, 14.5087);
  const square = vp("Square", "plaza", 46.0514, 14.506);
  const coast = vp("Coast", "beach", 45.5144, 13.5906);
  const gallery = vp("Gallery", "museum", 46.0529, 14.501);
  const row = (p: typeof castle, sort_order: number, category = "landmark") => ({ ...p, day_index: 0, sort_order, category });

  it("swaps the far stop for a fetched place close to the rest of the day", () => {
    const movable = [row(castle, 10), row(coast, 20, "beach"), row(square, 30)];
    expect(hopMinutes(castle, coast)).toBeGreaterThan(60);
    const out = fixLongHops({
      movable, fixed: [], pool: [gallery], used: new Set(movable.map((m) => m.place_id)),
      kindOf: kindOfCategory, placeKind: () => "sight", toItem: (p, was) => ({ ...was, ...p }),
    });
    expect(out.items.map((i) => i.name)).toEqual(["Castle", "Gallery", "Square"]);
    expect(longestHop(out.items)).toBeLessThanOrEqual(60);
  });

  it("never moves a locked card; with nothing to swap, the far stop goes back to More places", () => {
    const lockedCoast = row(coast, 20, "beach");
    const out = fixLongHops({
      movable: [row(castle, 10), row(square, 30)], fixed: [lockedCoast], pool: [], used: new Set(),
      kindOf: kindOfCategory, placeKind: () => "sight", toItem: (p, was) => ({ ...was, ...p }),
    });
    // the castle and square can't both be removed without a swap; the locked coast stays
    expect(out.fixes.every((f) => f.removed !== lockedCoast.place_id)).toBe(true);
    expect(out.dropped.length).toBeGreaterThan(0);
  });

  it("swaps food for food", () => {
    expect(kindOfCategory("food")).toBe("food");
    expect(kindOfCategory("café")).toBe("breakfast");
    expect(kindOfCategory("bar")).toBe("night");
    expect(kindOfCategory("museum")).toBe("sight");
  });
});
