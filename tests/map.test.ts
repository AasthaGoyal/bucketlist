import { describe, expect, it } from "vitest";
import { bestDirectionsMode, dayRoute, directionsUrl, flightArc, legFeatures } from "@/lib/map";

describe("map helpers", () => {
  it("flight arcs start and end at the airports and bulge sideways", () => {
    const a = { lat: 41.9, lng: 12.5 };
    const b = { lat: 37.98, lng: 23.73 };
    const arc = flightArc(a, b);
    expect(arc[0]).toEqual([12.5, 41.9]);
    expect(arc[arc.length - 1]).toEqual([23.73, 37.98]);
    const mid = arc[Math.floor(arc.length / 2)];
    const straightMidLat = (a.lat + b.lat) / 2;
    expect(Math.abs(mid[1] - straightMidLat)).toBeGreaterThan(0.5);
  });

  it("builds one styled line per journey; flights are curved, trains straight", () => {
    const fc = legFeatures([{ lat: 47, lng: 8 }, { lat: 46.7, lng: 7.9 }, { lat: 41.9, lng: 12.5 }], ["scenic", "flight"]);
    expect(fc.features).toHaveLength(2);
    expect(fc.features[0].geometry.coordinates).toHaveLength(2);
    expect(fc.features[1].geometry.coordinates.length).toBeGreaterThan(10);
    expect(fc.features[0].properties!.dashed).toBe(0);
    expect(fc.features[1].properties!.dashed).toBe(1);
  });

  it("numbers a day's places in order and skips ones without coordinates", () => {
    const r = dayRoute([
      { id: "a", lat: 48.858, lng: 2.294 },
      { id: "x", lat: null, lng: null },
      { id: "b", lat: 48.861, lng: 2.289 },
      { id: "c", lat: 48.86, lng: 2.337 },
    ]);
    expect(r.map((s) => [s.item.id, s.n])).toEqual([["a", 1], ["b", 2], ["c", 3]]);
    expect(r[0].hintFromPrev).toBeNull();
    expect(r[1].hintFromPrev?.mode).toBe("walk");
    expect(r[2].hintFromPrev?.mode).toBe("transit");
    expect(bestDirectionsMode(r)).toBe("transit");
    expect(bestDirectionsMode(r.slice(0, 2))).toBe("walking");
  });

  it("makes a Google Maps directions link with waypoints", () => {
    const url = directionsUrl([{ lat: 1, lng: 2 }, { lat: 3, lng: 4 }, { lat: 5, lng: 6 }], "walking")!;
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe("https://www.google.com/maps/dir/");
    expect(u.searchParams.get("origin")).toBe("1.00000,2.00000");
    expect(u.searchParams.get("destination")).toBe("5.00000,6.00000");
    expect(u.searchParams.get("waypoints")).toBe("3.00000,4.00000");
    expect(directionsUrl([{ lat: 1, lng: 2 }])).toBeNull();
  });
});
