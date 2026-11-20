import { describe, expect, it } from "vitest";
import { matchDestination, rankForVibe, toExperience, type Experience } from "@/lib/viator";

const list = [
  { destinationId: 1, name: "Luzern", type: "CITY", center: { latitude: 47.05, longitude: 8.31 } },
  { destinationId: 2, name: "Zurich", type: "CITY", center: { latitude: 47.37, longitude: 8.54 } },
  { destinationId: 3, name: "Switzerland", type: "COUNTRY", center: { latitude: 46.8, longitude: 8.2 } },
];

describe("matching a stop to a Viator city", () => {
  it("handles different spellings nearby", () => {
    expect(matchDestination("Lucerne", 47.05, 8.31, list)?.destinationId).toBe(1);
    expect(matchDestination("Zürich", 47.377, 8.54, list)?.destinationId).toBe(2);
  });
  it("falls back to the nearest city close by, and gives up when far away", () => {
    expect(matchDestination("Kriens", 47.03, 8.28, list)?.destinationId).toBe(1);
    expect(matchDestination("Kyoto", 35.0, 135.7, list)).toBeNull();
  });
  it("never matches a whole country", () => {
    expect(matchDestination("Switzerland", 46.8, 8.2, list)?.destinationId).not.toBe(3);
  });
});

describe("Viator products", () => {
  const product = {
    productCode: "5040P1",
    title: "Mt Pilatus Golden Round Trip",
    description: "Ride the world's steepest cogwheel railway, then a cable car and boat back to Lucerne. ".repeat(4),
    images: [{ isCover: true, variants: [{ url: "s.jpg", width: 200, height: 133 }, { url: "m.jpg", width: 720, height: 480 }, { url: "l.jpg", width: 1200, height: 800 }] }],
    reviews: { totalReviews: 1203, combinedAverageRating: 4.82 },
    duration: { fixedDurationInMinutes: 330 },
    pricing: { summary: { fromPrice: 189 }, currency: "NZD" },
    productUrl: "https://www.viator.com/tours/Lucerne/x/d608-5040P1?pid=P1&mcid=42383&medium=api",
    flags: ["FREE_CANCELLATION"],
  };
  it("become tidy experiences, keeping the affiliate link untouched", () => {
    const e = toExperience(product, "USD");
    expect(e).toMatchObject({ code: "5040P1", image: "m.jpg", rating: 4.8, reviews: 1203, durationMin: 330, fromPrice: 189, currency: "NZD", freeCancellation: true });
    expect(e.url).toBe(product.productUrl);
    expect(e.blurb.length).toBeLessThanOrEqual(160);
  });

  const ex = (title: string, rating: number, reviews: number): Experience => ({ code: title, title, blurb: "", image: null, rating, reviews, durationMin: 60, fromPrice: 50, currency: "NZD", url: "u", freeCancellation: false });
  it("rank what fits the traveller first and drop weakly-reviewed ones", () => {
    const ranked = rankForVibe([ex("Old Town Walking Tour", 4.9, 900), ex("Swiss Chocolate & Cheese Tasting", 4.7, 300), ex("Brand new boat ride", 5, 3)], { traveler_types: ["foodie"] });
    expect(ranked.map((e) => e.title)).toEqual(["Swiss Chocolate & Cheese Tasting", "Old Town Walking Tour"]);
  });
});
