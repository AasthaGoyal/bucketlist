import { describe, expect, it } from "vitest";
import { buildItinerary, ideasFrom } from "@/lib/ai/rules";
import { reachable } from "@/lib/ai/shared";
import { fixLongHops, hopMinutes, kindOfCategory, longestHop, MAX_HOP_MIN, medianCentre } from "@/lib/ai/nearby";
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

  it("keeps a coastal city's own beaches", () => {
    const { rows } = planned(niceFound(), NICE, 2);
    expect(rows.map((r) => r.title)).toContain("Castel Plage");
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
