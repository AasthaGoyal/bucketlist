import { describe, expect, it } from "vitest";
import { fitBox, matchCountries, pinchStep, zoomAround } from "@/lib/map-gestures";
import { allCountries, currencyForCountry, findCountry } from "@/lib/countries";

describe("pinch-to-zoom maths", () => {
  it("fingers moving apart zoom in around their midpoint", () => {
    const st = pinchStep([{ x: 100, y: 100 }, { x: 200, y: 100 }], [{ x: 50, y: 100 }, { x: 250, y: 100 }]);
    expect(st.factor).toBeCloseTo(2);
    expect(st).toMatchObject({ cx: 150, cy: 100, dx: 0, dy: 0 });
  });
  it("two fingers sliding together pan without zooming", () => {
    const st = pinchStep([{ x: 100, y: 100 }, { x: 200, y: 100 }], [{ x: 120, y: 130 }, { x: 220, y: 130 }]);
    expect(st.factor).toBeCloseTo(1);
    expect(st).toMatchObject({ dx: 20, dy: 30 });
  });
  it("zooming keeps the pinch point still and respects limits", () => {
    const v = zoomAround({ k: 1, x: 0, y: 0 }, 2, 300, 200);
    expect(v).toEqual({ k: 2, x: -300, y: -200 });
    expect(zoomAround({ k: 11, x: 0, y: 0 }, 3, 0, 0).k).toBe(12);
    expect(zoomAround({ k: 1, x: 0, y: 0 }, 0.5, 0, 0).k).toBe(1);
  });
  it("frames a country box in the map", () => {
    const v = fitBox([[400, 200], [480, 260]], 960, 500, 0.25);
    expect(v.k).toBeGreaterThan(4);
    // centre of the box lands in the centre of the map
    expect(440 * v.k + v.x).toBeCloseTo(480);
    expect(230 * v.k + v.y).toBeCloseTo(250);
  });
});

describe("country search", () => {
  const list = [{ name: "Japan" }, { name: "Jamaica" }, { name: "Côte d'Ivoire" }, { name: "New Zealand" }, { name: "Papua New Guinea" }, { name: "Niger" }, { name: "Nigeria" }];
  it("matches starts first, ignores accents, and finds words inside names", () => {
    expect(matchCountries("ja", list).map((c) => c.name)).toEqual(["Jamaica", "Japan"]);
    expect(matchCountries("cote", list).map((c) => c.name)).toEqual(["Côte d'Ivoire"]);
    expect(matchCountries("new", list).map((c) => c.name)).toEqual(["New Zealand", "Papua New Guinea"]);
    expect(matchCountries("", list)).toEqual([]);
  });
});

describe("home country → currency", () => {
  it("knows every country and fills in its currency", () => {
    expect(allCountries().length).toBeGreaterThan(240);
    expect(currencyForCountry("New Zealand")).toEqual({ currency: "NZD", native: "NZD", supported: true });
    expect(currencyForCountry("thailand").currency).toBe("THB");
    expect(currencyForCountry("UK").currency).toBe("GBP");
    expect(currencyForCountry("Germany").currency).toBe("EUR");
  });
  it("falls back to USD when we can't show prices in that currency", () => {
    expect(currencyForCountry("Fiji")).toEqual({ currency: "USD", native: "FJD", supported: false });
  });
  it("ignores half-typed or unknown names", () => {
    expect(findCountry("New Zea")).toBeNull();
    expect(currencyForCountry("Atlantis")).toEqual({ currency: "USD", native: null, supported: true });
  });
});
