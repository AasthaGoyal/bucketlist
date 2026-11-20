import { describe, expect, it } from "vitest";
import {
  bestLabel,
  bestMonths,
  consecutiveRuns,
  monthRange,
  monthlyNormals,
  seasonBoxes,
  sharedBestMonths,
  summarize,
  type DailyWeather,
  type MonthNormal,
} from "@/lib/climate";

/** Build normals from 12 [high, low, rainMm, rainyDays, snowDays] tuples. */
const normals = (rows: [number, number, number, number, number][]): MonthNormal[] =>
  rows.map(([high, low, rainMm, rainyDays, snowDays], month) => ({ month, high, low, rainMm, rainyDays, snowDays }));

// Alpine-ish northern climate
const ALPS = normals([
  [2, -6, 60, 9, 8], [4, -5, 60, 8, 7], [9, -1, 70, 10, 4], [13, 3, 80, 11, 1],
  [18, 7, 110, 13, 0], [22, 10, 130, 13, 0], [24, 12, 140, 12, 0], [23, 12, 140, 12, 0],
  [19, 9, 100, 10, 0], [14, 5, 80, 9, 0], [7, 0, 70, 10, 3], [3, -4, 70, 10, 7],
]);
// Monsoon tropical: wet Nov–Mar
const TROPIC = normals([
  [30, 23, 300, 20, 0], [30, 23, 280, 19, 0], [30, 23, 220, 16, 0], [31, 23, 120, 10, 0],
  [31, 23, 80, 7, 0], [30, 22, 60, 5, 0], [29, 22, 50, 4, 0], [29, 22, 40, 4, 0],
  [30, 22, 60, 5, 0], [31, 23, 110, 9, 0], [31, 23, 190, 15, 0], [30, 23, 280, 19, 0],
]);

describe("climate helpers", () => {
  it("formats month ranges and finds wrap-around runs", () => {
    expect(monthRange([11, 0, 1])).toBe("Dec–Feb");
    expect(consecutiveRuns([0, 1, 5, 6, 11])).toEqual([[5, 6], [11, 0, 1]]);
    expect(bestLabel([3, 4, 8, 9])).toBe("Apr–May, Sep–Oct");
  });

  it("computes monthly normals from daily data", () => {
    const d: DailyWeather = {
      time: ["2023-01-01", "2023-01-02", "2024-01-01", "2023-07-01"],
      tmax: [2, 4, 3, 25],
      tmin: [-2, 0, -1, 15],
      precip: [5, 0, 2, 0],
      snow: [3, 0, 0, 0],
    };
    const n = monthlyNormals(d);
    expect(n[0].high).toBe(3);
    expect(n[0].rainyDays).toBe(1); // 2 rainy days over 2 years
    expect(n[0].snowDays).toBe(0.5);
    expect(n[6].high).toBe(25);
  });
});

describe("season boxes", () => {
  it("uses northern seasons with snowy winters", () => {
    const boxes = seasonBoxes(ALPS, 46.7, [6, 7]);
    expect(boxes.map((b) => b.name)).toEqual(["Winter", "Spring", "Summer", "Autumn"]);
    expect(boxes[0].label).toBe("Dec–Feb");
    expect(boxes[0].note).toContain("snowy");
    expect(boxes[2].note).toContain("busiest");
  });

  it("flips season names in the southern hemisphere", () => {
    const boxes = seasonBoxes(ALPS, -33.9);
    expect(boxes.find((b) => b.label === "Dec–Feb")?.name).toBe("Summer");
    expect(boxes.find((b) => b.label === "Jun–Aug")?.name).toBe("Winter");
  });

  it("shows dry/wet seasons for tropical places", () => {
    const s = summarize(TROPIC, -8.5);
    expect(s.tropical).toBe(true);
    const names = s.boxes.map((b) => `${b.name} ${b.label}`);
    expect(names).toContain("Dry season Apr–Oct");
    expect(names).toContain("Wet season Nov–Mar");
  });
});

describe("best months", () => {
  it("picks warm, drier months and avoids snowy winter", () => {
    const best = bestMonths(ALPS);
    expect(best).toEqual(expect.arrayContaining([5, 6, 7]));
    expect(best).not.toContain(0);
  });

  it("never recommends wet-season months in the tropics", () => {
    const best = summarize(TROPIC, -8.5).best;
    expect(best.every((m) => TROPIC[m].rainMm < 150)).toBe(true);
  });

  it("fills a single busy-month gap", () => {
    const best = bestMonths(ALPS, [6]);
    expect(best).toContain(6);
  });

  it("finds months that suit every stop", () => {
    const a = summarize(ALPS, 46.7);
    const b = summarize(ALPS, 45);
    expect(sharedBestMonths([a, b])).toEqual(a.best);
  });
});

import { sharedValueMonths, shoulderMonths } from "@/lib/climate";

describe("shoulder season", () => {
  it("finds decent-weather months outside peak, next to the best months", () => {
    const s = summarize(ALPS, 46.7, [6, 7]); // Jul–Aug peak
    expect(s.peak).toEqual([6, 7]);
    expect(s.shoulder.length).toBeGreaterThan(0);
    expect(s.shoulder.some((m) => m === 4 || m === 8 || m === 9)).toBe(true); // May / Sep / Oct
    expect(s.shoulder.every((m) => !s.best.includes(m) && !s.peak.includes(m))).toBe(true);
    expect(s.shoulder).not.toContain(0); // never deep winter
  });

  it("never calls a wet tropical month shoulder", () => {
    const s = summarize(TROPIC, -8.5, [6, 7]);
    expect(s.shoulder.every((m) => TROPIC[m].rainMm < 150)).toBe(true);
  });

  it("finds good-value months shared by every stop", () => {
    const a = { best: [5, 6, 7, 8], shoulder: [4, 9], peak: [6, 7] };
    const b = { best: [4, 5, 8, 9], shoulder: [3, 10], peak: [6, 7] };
    expect(sharedValueMonths([a, b])).toEqual([4, 5, 8, 9]);
  });

  it("returns nothing for shoulder when every decent month is best", () => {
    expect(shoulderMonths(ALPS, [...Array(12).keys()], [])).toEqual([]);
  });
});

import { nextGoodMonth } from "@/lib/climate";

describe("next good month (Home: go soon)", () => {
  it("finds the next shoulder or best month after now, wrapping the year", () => {
    const c = { best: [5, 6, 7, 8], shoulder: [4, 9] };
    expect(nextGoodMonth(c, 1)).toEqual({ month: 4, kind: "shoulder" }); // Feb → May
    expect(nextGoodMonth(c, 6)).toEqual({ month: 7, kind: "best" }); // Jul → Aug
    expect(nextGoodMonth(c, 10)).toEqual({ month: 4, kind: "shoulder" }); // Nov → next May
    expect(nextGoodMonth({ best: [], shoulder: [] }, 3)).toBeNull();
  });
});
