import { describe, expect, it } from "vitest";
import { travelHint } from "@/lib/travel";

describe("travel hints", () => {
  const tower = { lat: 48.8584, lng: 2.2945 }; // Eiffel Tower
  const trocadero = { lat: 48.8616, lng: 2.2893 }; // ~0.5 km
  const louvre = { lat: 48.8606, lng: 2.3376 }; // ~3.2 km
  const versailles = { lat: 48.8049, lng: 2.1204 }; // ~14 km
  const lyon = { lat: 45.764, lng: 4.8357 };

  it("walks short hops", () => {
    const h = travelHint(tower, trocadero)!;
    expect(h.mode).toBe("walk");
    expect(h.minutes).toBeGreaterThan(5);
    expect(h.minutes).toBeLessThan(15);
  });
  it("uses transit across town", () => {
    expect(travelHint(tower, louvre)!.mode).toBe("transit");
    expect(travelHint(tower, versailles)!.minutes).toBeLessThan(75);
  });
  it("flags long hops", () => {
    expect(travelHint(tower, lyon)!.mode).toBe("long");
  });
  it("skips missing coordinates and same place", () => {
    expect(travelHint(tower, { lat: null as unknown as number, lng: 2 })).toBeNull();
    expect(travelHint(tower, tower)).toBeNull();
  });
});
