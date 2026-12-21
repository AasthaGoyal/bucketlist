import { describe, expect, it } from "vitest";
import { buildItinerary, classify, clusterByDay, planSearches } from "@/lib/ai/rules";
import type { VettedPlace } from "@/lib/places";
import { ItinerarySchema, type Profile } from "@/lib/schemas";

const profile: Profile = { traveler_types: ["foodie", "culture"], interests: ["street food", "museums", "viewpoints"], pace: "balanced", budget_style: "mid" };

let n = 0;
const place = (type: string, lat: number, lng: number, extra: Partial<VettedPlace> = {}): VettedPlace => ({
  place_id: `p${++n}`, name: `${type} ${n}`, address: `Rua ${n}, 1100-001 Lisboa, Portugal`, lat, lng,
  rating: 4.5, review_count: 500, price_level: "PRICE_LEVEL_MODERATE", type, opening_hours: [],
  latest_review_at: null, recent_review_snippets: [], ...extra,
});

describe("rules engine", () => {
  it("plans searches from interests, always including food, capped at 8", () => {
    const s = planSearches(profile, "Lisbon");
    expect(s.length).toBeLessThanOrEqual(8);
    expect(s.some((x) => x.query.includes("street food"))).toBe(true);
    expect(s.some((x) => x.query.includes("museums"))).toBe(true);
    expect(s.every((x) => x.query.endsWith("in Lisbon"))).toBe(true);
  });

  it("classifies place types into roles and emojis", () => {
    expect(classify(place("museum", 0, 0)).role).toBe("sight");
    expect(classify(place("cafe", 0, 0)).role).toBe("breakfast");
    expect(classify(place("night_club", 0, 0)).emoji).toBe("🪩");
    expect(classify(place("restaurant", 0, 0, { name: "Hygge Kaffe" })).role).toBe("breakfast");
    expect(classify(place("tourist_attraction", 0, 0, { name: "Miradouro de Santa Luzia" })).emoji).toBe("🌅");
    expect(classify(place("tourist_attraction", 0, 0, { name: "Oceanário de Lisboa" })).emoji).toBe("🐠");
    expect(classify(place("restaurant", 0, 0)).role).toBe("food");
    // 21 Dec Nice run: beaches were labelled bars ("pub" inside "publique"/"Public") and adventure ("tour" inside "tourist")
    expect(classify(place("beach", 0, 0, { name: "Plage publique de l’opera" })).category).toBe("beach");
    expect(classify(place("beach", 0, 0, { name: "Ponchettes Public Beach" })).category).toBe("beach");
    expect(classify(place("tourist_attraction", 0, 0, { name: "Plage de Nice" })).category).toBe("beach");
    expect(classify(place("tourist_attraction", 0, 0, { name: "Fort du Mont Alban" })).category).not.toBe("adventure");
    expect(classify(place("bar", 0, 0, { name: "Le Bar du Port" })).role).toBe("night");
    expect(classify(place("spa", 0, 0, { name: "Salvana" })).category).toBe("wellness");
    expect(classify(place("tour_agency", 0, 0, { name: "Nice e-bike tours" })).category).toBe("adventure");
  });

  it("clusters far-apart places onto different days", () => {
    const west = [place("museum", 38.7, -9.2), place("park", 38.71, -9.21)];
    const east = [place("museum", 38.7, -9.0), place("park", 38.71, -9.01)];
    const groups = clusterByDay([...west, ...east], 2);
    const ids = groups.map((g) => g.map((p) => p.place_id).sort().join());
    expect(ids).toContain(west.map((p) => p.place_id).sort().join());
    expect(ids).toContain(east.map((p) => p.place_id).sort().join());
  });

  it("builds a valid itinerary with no repeats, following the pace template", () => {
    const found = [
      ...[0, 1, 2, 3].map((i) => place("museum", 38.7 + i * 0.01, -9.1)),
      ...[0, 1, 2, 3].map((i) => place("restaurant", 38.7 + i * 0.01, -9.11)),
    ].map((p) => ({ place: p, interest: "museums" }));
    const { itinerary } = buildItinerary(profile, { destination: "Lisbon", days: 2, budget: 200, currency: "EUR" }, found);
    expect(() => ItinerarySchema.parse(itinerary)).not.toThrow();
    const all = itinerary.days.flatMap((d) => d.activities.map((a) => a.place_id));
    expect(new Set(all).size).toBe(all.length);
    expect(itinerary.days[0].activities.map((a) => a.time_slot)).toEqual(["morning", "afternoon", "afternoon", "evening"]);
    const total = itinerary.days.flatMap((d) => d.activities).reduce((s, a) => s + a.est_cost, 0);
    expect(total).toBeLessThanOrEqual(200);
  });
});

describe("arrival day", () => {
  it("drops the morning after a long journey, and most of the day after a very long one", () => {
    const found = [
      ...[0, 1, 2, 3].map((i) => place("museum", 38.7 + i * 0.01, -9.1)),
      ...[0, 1, 2, 3].map((i) => place("restaurant", 38.7 + i * 0.01, -9.11)),
    ].map((p) => ({ place: p, interest: "museums" }));
    const trip = { destination: "Lisbon", days: 2, budget: 200, currency: "EUR" };
    const slots = (min: number) => buildItinerary(profile, { ...trip, arrival_travel_min: min }, found).itinerary.days[0].activities.map((a) => a.time_slot);
    expect(slots(60)).toContain("morning");
    expect(slots(150)).not.toContain("morning");
    expect(slots(480)).toEqual(["evening"]);
    // day 2 is unaffected
    expect(buildItinerary(profile, { ...trip, arrival_travel_min: 480 }, found).itinerary.days[1].activities[0].time_slot).toBe("morning");
  });
});
