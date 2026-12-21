import { describe, expect, it } from "vitest";
import { costLabel, costTotal, itemCost, settleCost, totalLabel } from "@/lib/prices";

const NEW = "2026-12-22T00:00:00Z";
const OLD = "2026-12-01T00:00:00Z";

describe("prices: unknown is never shown as free", () => {
  it("stores no price when Google has no price level, or when there's no budget to scale it", () => {
    expect(settleCost(12, null, true, "museum")).toBeNull();
    expect(settleCost(12, "PRICE_LEVEL_MODERATE", false, "food")).toBeNull();
    expect(settleCost(0, undefined, false, "food")).toBeNull();
    expect(settleCost(18.4, "PRICE_LEVEL_MODERATE", true, "food")).toBe(18);
    expect(settleCost(0, "PRICE_LEVEL_MODERATE", true, "food")).toBeNull(); // a priced place never rounds to free
  });

  it("is Free only when Google says the place is free, and never for food or drink", () => {
    expect(settleCost(0, "PRICE_LEVEL_FREE", false, "nature")).toBe(0);
    expect(settleCost(0, "PRICE_LEVEL_FREE", true, "landmark")).toBe(0);
    expect(settleCost(0, "PRICE_LEVEL_FREE", true, "food")).toBeNull();
    expect(settleCost(0, "PRICE_LEVEL_FREE", true, "café")).toBeNull();
    expect(settleCost(0, "PRICE_LEVEL_FREE", true, "bar")).toBeNull();
  });

  it("labels each item: a price, Free, or Price not available", () => {
    expect(costLabel(itemCost({ est_cost: null, category: "nature", created_at: NEW }, 0), "NZD")).toBe("Price not available");
    expect(costLabel(itemCost({ est_cost: 0, category: "nature", created_at: NEW }, 0), "NZD")).toBe("Free");
    expect(costLabel(itemCost({ est_cost: 0, category: "food", created_at: NEW }, 500), "NZD")).toBe("Price not available");
    expect(costLabel(itemCost({ est_cost: 25, category: "food", created_at: NEW }, 500), "NZD")).toMatch(/25/);
  });

  it("treats 0 on trips saved before the fix as unknown when the trip had no budget", () => {
    expect(itemCost({ est_cost: 0, category: "landmark", created_at: OLD }, 0)).toBeNull();
    expect(itemCost({ est_cost: 0, category: "landmark", created_at: OLD }, 600)).toBe(0);
    expect(itemCost({ est_cost: 0, category: "food", created_at: OLD }, 600)).toBeNull();
  });

  it("totals say what they leave out, and never show 0 when nothing has a price", () => {
    const none = costTotal([{ est_cost: null }, { est_cost: 0, category: "food", created_at: NEW }], 0);
    expect(totalLabel(none, "NZD")).toBe("No price data yet");
    const some = costTotal([{ est_cost: 40, created_at: NEW }, { est_cost: null }, { est_cost: null }, { est_cost: null }], 300);
    expect(totalLabel(some, "NZD")).toMatch(/^NZ\$40 \+ 3 places without prices$/);
    const free = costTotal([{ est_cost: 0, category: "nature", created_at: NEW }], 0);
    expect(totalLabel(free, "NZD")).toMatch(/0/);
  });
});
