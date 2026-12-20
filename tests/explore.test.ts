import { describe, expect, it } from "vitest";
import { climateKey, destLegs, newDestination, schedule, totals, warnings } from "@/lib/explore";
import { summarize, type MonthNormal } from "@/lib/climate";

const mild = (month: number): MonthNormal => ({ month, high: 24, low: 14, rainMm: 30, rainyDays: 4, snowDays: 0 });
const cold = (month: number): MonthNormal => ({ month, high: 4, low: -4, rainMm: 60, rainyDays: 10, snowDays: 8 });

describe("explore", () => {
  it("defaults a country to its top places up to the ideal length", () => {
    const italy = newDestination({ type: "guide", id: "italy" }, "comfortable");
    const legs = destLegs(italy);
    expect(legs[0].name).toBe("Amalfi Coast"); // the guide's travel order (route-order.ts), not the gateway
    const days = legs.reduce((s, l) => s + l.days, 0);
    expect(days).toBeGreaterThanOrEqual(8);
    expect(days).toBeLessThanOrEqual(11);
  });

  it("builds a single leg for a city with its price override", () => {
    const paris = newDestination({ type: "guide", id: "france/paris" }, "backpacker");
    const [leg] = destLegs(paris);
    expect(leg).toMatchObject({ name: "Paris", days: 3, dailyUsd: 100, flag: "🇫🇷" });
  });

  it("uses the country's prices for geocoded places", () => {
    const d = newDestination({ type: "geo", place: { name: "Grindelwald", country: "Switzerland", iso2: "CH", lat: 46.62, lng: 8.04 } }, "comfortable");
    expect(destLegs(d)[0].dailyUsd).toBe(250);
  });

  it("totals days and budget", () => {
    const paris = destLegs(newDestination({ type: "guide", id: "france/paris" }, "comfortable"));
    const t = totals(paris);
    expect(t).toEqual({ days: 3, usd: 690, unknownDays: 0 });
  });

  it("schedules legs back to back across months", () => {
    const legs = [
      ...destLegs({ ...newDestination({ type: "guide", id: "france/paris" }, "comfortable"), days: 3 }),
      ...destLegs({ ...newDestination({ type: "guide", id: "italy/rome" }, "comfortable"), days: 3 }),
    ];
    const s = schedule(legs, "2026-05-30");
    expect(s[0].months).toEqual([4, 5]); // May 30 – Jun 1
    expect(s[1].startDay).toBe(3);
    expect(s[1].months).toEqual([5]);
  });

  it("warns about poor months and guide notes", () => {
    const legs = destLegs(newDestination({ type: "guide", id: "switzerland/interlaken" }, "comfortable"));
    const normals = [...Array(12).keys()].map((m) => (m >= 4 && m <= 8 ? mild(m) : cold(m)));
    const climates = { [climateKey(legs[0].lat, legs[0].lng)]: summarize(normals, 46.7) };
    const nov = warnings(schedule(legs, "2026-11-10"), climates);
    expect(nov).toHaveLength(1);
    expect(nov[0].kind).toBe("warn");
    expect(nov[0].text).toContain("Interlaken in Nov");
    expect(nov[0].text).toContain("lifts closed");
    // July is best weather but not peak in this fake climate → no notes at all
    expect(warnings(schedule(legs, "2026-07-10"), climates)).toHaveLength(0);
  });

  it("marks shoulder months as good value and peak months as busy", () => {
    const legs = destLegs(newDestination({ type: "guide", id: "switzerland/interlaken" }, "comfortable"));
    const normals = [...Array(12).keys()].map((m) => (m >= 4 && m <= 8 ? mild(m) : cold(m)));
    const climate = { ...summarize(normals, 46.7, [6, 7]), shoulder: [9], best: [5, 6, 7, 8] };
    const climates = { [climateKey(legs[0].lat, legs[0].lng)]: climate };
    expect(warnings(schedule(legs, "2026-10-05"), climates).map((w) => w.kind)).toEqual(["value"]);
    expect(warnings(schedule(legs, "2026-07-10"), climates).map((w) => w.kind)).toEqual(["peak"]);
  });
});

describe("planner start point follows the guide's travel order", () => {
  it("starts at the first picked place in ROUTE_ORDER, so Italy doesn't double back past Rome", async () => {
    const { countryPlaces, newDestination, startPlaceName } = await import("@/lib/explore");
    const italy = newDestination({ type: "guide", id: "italy" } as never, "mid" as never);
    expect(startPlaceName(italy)).toBe("Amalfi Coast");
    expect(countryPlaces(italy).filter((p) => p.days > 0).map((p) => p.name)).toEqual(["Amalfi Coast", "Rome", "Florence", "Venice"]);
    const unpicked = { ...italy, picks: { ...italy.picks, "Amalfi Coast": 0 } };
    expect(startPlaceName(unpicked)).toBe("Rome");
  });
});
