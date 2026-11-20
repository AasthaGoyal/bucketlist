import { describe, expect, it } from "vitest";
import { orderRoute, pathLength } from "@/lib/route";
import { countryPlaces, destLegs, newDestination, tripLegs } from "@/lib/explore";

describe("route ordering", () => {
  // points on a line, given scrambled
  const A = { name: "A", lat: 0, lng: 0 }, B = { name: "B", lat: 0, lng: 1 }, C = { name: "C", lat: 0, lng: 2 }, D = { name: "D", lat: 0, lng: 3 };

  it("orders scrambled points along a line starting nearest the arrival point", () => {
    expect(orderRoute([C, A, D, B], { lat: 0, lng: -1 }).map((p) => p.name)).toEqual(["A", "B", "C", "D"]);
    expect(orderRoute([C, A, D, B], { lat: 0, lng: 4 }).map((p) => p.name)).toEqual(["D", "C", "B", "A"]);
  });

  it("never makes the path longer than nearest-neighbour", () => {
    const pts = [A, D, B, C];
    const r = orderRoute(pts, null);
    expect(pathLength(r)).toBeLessThanOrEqual(pathLength(pts));
  });
});

describe("country routes", () => {
  it("starts Switzerland at Zurich (the arrival city) and doesn't zig-zag", () => {
    const ch = newDestination({ type: "guide", id: "switzerland" }, "comfortable");
    const all = { ...ch, picks: { Zurich: 1, Lucerne: 1, Interlaken: 2, Lauterbrunnen: 1, Zermatt: 2, Geneva: 1 } };
    const names = destLegs(all).map((l) => l.name);
    expect(names[0]).toBe("Zurich");
    expect(names.indexOf("Lucerne")).toBeLessThan(names.indexOf("Interlaken"));
    expect(Math.abs(names.indexOf("Interlaken") - names.indexOf("Lauterbrunnen"))).toBe(1); // neighbours stay together
  });

  it("continues from the previous country: Paris → Switzerland enters near Geneva", () => {
    const paris = newDestination({ type: "guide", id: "france/paris" }, "comfortable");
    const ch = newDestination({ type: "guide", id: "switzerland" }, "comfortable");
    const withGeneva = { ...ch, picks: { ...ch.picks, Geneva: 1, Zurich: 1 } };
    const legs = tripLegs([paris, withGeneva]);
    expect(legs[0].name).toBe("Paris");
    expect(legs[1].name).toBe("Geneva");
  });

  it("includes user-added places in the route", () => {
    const ch = newDestination({ type: "guide", id: "switzerland" }, "comfortable");
    const d = { ...ch, extras: [{ name: "Grindelwald", lat: 46.624, lng: 8.041, days: 1 }] };
    const names = destLegs(d).map((l) => l.name);
    expect(names).toContain("Grindelwald");
    const places = countryPlaces(d);
    expect(places.find((p) => p.name === "Grindelwald")?.extra).toBe(true);
  });
});
