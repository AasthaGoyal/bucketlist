import { describe, expect, it } from "vitest";
import { fitTours, pickTours, reasonFor, type PlanRow } from "@/lib/tour-picks";
import type { Experience } from "@/lib/viator";

const tour = (code: string, title: string, o: Partial<Experience> = {}): Experience => ({
  code, title, blurb: "", image: null, rating: 4.9, reviews: 300, durationMin: 120, fromPrice: 100, currency: "NZD",
  url: `https://www.viator.com/tours/x/${code}`, freeCancellation: true, ...o,
});

const food = tour("F1", "Tsukiji Street Food Tasting Tour");
const hike = tour("H1", "Mount Takao Guided Hike");
const museum = tour("M1", "Ghibli Museum Art Walk");
const pricey = tour("P1", "Private Kaiseki Food Experience", { fromPrice: 700 });
const dayTrip = tour("D1", "Food tour day trip to Kyoto from Tokyo", { durationMin: 600 });

const row = (day: number, sort: number, category: string, reviews = 500, slot: PlanRow["time_slot"] = "morning"): PlanRow => ({
  day_index: day, sort_order: sort, time_slot: slot, category, review_count: reviews, duration_min: 90, lat: null, lng: null, movable: true,
});

describe("which tours fit the traveller", () => {
  it("gives a foodie the food tour and an adventurer the hike", () => {
    expect(fitTours([hike, food, museum], { traveler_types: ["foodie"] })[0].exp.code).toBe("F1");
    expect(fitTours([food, hike, museum], { traveler_types: ["adventure"] })[0].exp.code).toBe("H1");
  });

  it("adds nothing when nothing matches who they are", () => {
    expect(fitTours([museum], { traveler_types: ["nightlife"] })).toEqual([]);
  });

  it("uses interests too, without the 'loved on past trips' note", () => {
    const f = fitTours([museum], { interests: ["museum (loved on past trips)"] });
    expect(f[0].label).toBe("you're into museum");
  });

  it("keeps a shoestring budget away from a NZ$700 tour", () => {
    expect(fitTours([pricey], { traveler_types: ["foodie"], budget_style: "shoestring" }, { perDayBudget: 200, currency: "NZD" })).toEqual([]);
    expect(fitTours([pricey], { traveler_types: ["foodie"], budget_style: "luxury" }, { perDayBudget: 200, currency: "NZD" })).toHaveLength(1);
  });

  it("skips long tours for a slow pace, weak tours, tours already in the trip and day trips to other stops", () => {
    const p = { traveler_types: ["foodie"] };
    expect(fitTours([tour("L", "Food tour", { durationMin: 480 })], { ...p, pace: "slow" })).toEqual([]);
    expect(fitTours([tour("W", "Food tour", { reviews: 5 })], p)).toEqual([]);
    expect(fitTours([food], p, { already: [food.url] })).toEqual([]);
    expect(fitTours([dayTrip], p, { otherStopNames: ["Tokyo", "Kyoto"], stopName: "Tokyo" })).toEqual([]);
  });

  it("explains why in plain words", () => {
    const f = fitTours([food], { traveler_types: ["foodie"] })[0];
    expect(reasonFor(f)).toMatch(/^✨ Picked for you: you love food · from NZ\$100.* · free cancellation$/);
  });
});

describe("putting tours into the days", () => {
  const profile = { traveler_types: ["foodie", "culture"] };

  it("1 tour for a short stop, 2 on different days for a 4+ day stop, 1 for a slow pace", () => {
    const fits = fitTours([food, museum], profile);
    const rows = [0, 1, 2, 3].flatMap((d) => [row(d, 10, "landmark"), row(d, 20, "food", 500, "afternoon")]);
    expect(pickTours({ fits, rows, days: [0, 1, 2] })).toHaveLength(1);
    const two = pickTours({ fits, rows, days: [0, 1, 2, 3] });
    expect(two).toHaveLength(2);
    expect(two[0].day).not.toBe(two[1].day);
    expect(pickTours({ fits, rows, days: [0, 1, 2, 3], pace: "slow" })).toHaveLength(1);
  });

  it("lands on the day whose theme matches and replaces a similar card", () => {
    const rows = [row(0, 10, "museum"), row(1, 10, "landmark"), row(1, 20, "food", 80, "afternoon")];
    const themes = [{ day_index: 0, theme: "Museums of Ueno", neighborhood: "Ueno" }, { day_index: 1, theme: "Street food in Tsukiji", neighborhood: "Tsukiji" }];
    const [p] = pickTours({ fits: fitTours([food], profile), rows, days: [0, 1], themes });
    expect(p.day).toBe(1);
    expect(p.replaces).toEqual([2]);
    expect(p.slot).toBe("afternoon");
  });

  it("a full-day tour takes the morning and sends the two weakest cards back to ideas", () => {
    const rows = [row(0, 10, "landmark", 900), row(0, 20, "museum", 50), row(0, 30, "food", 60, "afternoon")];
    const [p] = pickTours({ fits: fitTours([tour("FD", "Full-day food and temple tour", { durationMin: 480 })], profile), rows, days: [0] });
    expect(p.slot).toBe("morning");
    expect(p.replaces.sort()).toEqual([1, 2]);
    expect(p.sort_order).toBeLessThan(10);
  });

  it("never puts a long tour on the arrival day and never two of the same kind", () => {
    const long = tour("LG", "Day-long food tour", { durationMin: 480 });
    const rows = [row(0, 10, "landmark"), row(1, 10, "landmark")];
    expect(pickTours({ fits: fitTours([long], profile), rows, days: [0, 1], arrivalDay: 0 })[0].day).toBe(1);
    const twins = fitTours([food, tour("F2", "Ramen food tasting walk")], profile);
    expect(pickTours({ fits: twins, rows, days: [0, 1, 2, 3] })).toHaveLength(1);
  });

  it("leaves locked cards alone", () => {
    const rows = [{ ...row(0, 10, "food", 1), movable: false, locked: true }];
    expect(pickTours({ fits: fitTours([food], profile), rows, days: [0] })[0].replaces).toEqual([]);
  });
});
