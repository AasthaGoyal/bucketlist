/**
 * Prices on trips (20 Dec 2026 planner report, Task 1). "Unknown" (null) and "free" (0) are different things:
 *  - an item is Free only when Google says the place is free (PRICE_LEVEL_FREE);
 *  - food, cafés and bars are never Free;
 *  - without a price level, or without a trip budget to scale it, the price is unknown (null), never 0.
 */
import { fmtMoney } from "./itinerary";

/** Categories that always cost something (never shown as Free). */
const NEVER_FREE = /food|café|cafe|bar|nightlife|restaurant|breakfast|brunch|bakery/i;
export const neverFree = (category: string | null | undefined) => NEVER_FREE.test(category ?? "");

/**
 * Rows saved before this went live could hold 0 for "unknown": with no trip budget every estimate rounded to 0.
 * For those rows a 0 is only trusted as Free when the trip had a budget and the place isn't food or drink.
 */
export const PRICES_FIXED_FROM = "2026-12-21T16:45:00+13:00";

/** The cost to store for a planned activity: the planner's estimate only when we have real price data. */
export function settleCost(estimate: number | null | undefined, priceLevel: string | null | undefined, hasBudget: boolean, category: string | null): number | null {
  if (priceLevel === "PRICE_LEVEL_FREE") return neverFree(category) ? null : 0;
  if (!priceLevel || !hasBudget) return null;
  const c = Math.round(Number(estimate));
  return Number.isFinite(c) && c > 0 ? c : null;
}

type Costed = { est_cost: number | null; category?: string | null; created_at?: string | null };

/** What an item costs as far as we know: a number (0 = free) or null (price not available). */
export function itemCost(it: Costed, tripBudget?: number | null): number | null {
  if (it.est_cost == null) return null;
  const c = Number(it.est_cost);
  if (!Number.isFinite(c) || c < 0) return null;
  if (c > 0) return c;
  if (neverFree(it.category)) return null;
  const legacy = !it.created_at || it.created_at < new Date(PRICES_FIXED_FROM).toISOString();
  if (legacy && !(Number(tripBudget) > 0)) return null;
  return 0;
}

export function costLabel(cost: number | null, currency: string): string {
  return cost == null ? "Price not available" : cost === 0 ? "Free" : fmtMoney(cost, currency);
}

export type CostTotal = { sum: number; priced: number; missing: number };

export function costTotal(items: Costed[], tripBudget?: number | null): CostTotal {
  let sum = 0, priced = 0, missing = 0;
  for (const it of items) {
    const c = itemCost(it, tripBudget);
    if (c == null) missing++;
    else { sum += c; priced++; }
  }
  return { sum, priced, missing };
}

/** "NZ$40", "NZ$40 + 3 places without prices", or "No price data yet" when nothing has a price. */
export function totalLabel(t: CostTotal, currency: string): string {
  if (t.priced === 0) return t.missing ? "No price data yet" : fmtMoney(0, currency);
  if (!t.missing) return fmtMoney(t.sum, currency);
  return `${fmtMoney(t.sum, currency)} + ${t.missing} ${t.missing === 1 ? "place" : "places"} without prices`;
}

export const hasBudget = (budget: number | null | undefined) => Number(budget) > 0;
