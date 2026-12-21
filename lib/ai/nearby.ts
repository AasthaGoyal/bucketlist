/**
 * Keeps each day close to its stop. Uses only places already fetched and the app's own straight-line
 * travel estimate (lib/travel.ts), so it adds no Google calls.
 *
 *  1. Places farther than MAX_KM_FROM_CENTRE from the stop's centre are never planned automatically;
 *     they go to "More places" as day trips, with the travel time.
 *  2. After planning, any hop over MAX_HOP_MIN inside a day is swapped for a fetched place that keeps
 *     the day within the limit (or moved to "More places" when nothing fits). Locked cards never move.
 */
import type { VettedPlace } from "../places";
import { km, type Pt } from "../route";
import { travelHint } from "../travel";

/** Straight-line km from the stop's centre (≈ 50 min by transit with the app's estimate). */
export const MAX_KM_FROM_CENTRE = 12;
/** Longest hop between two consecutive stops of a day that the planner may create. */
export const MAX_HOP_MIN = 60;
/** How close food must be to a day trip to be suggested with it. */
export const DAY_TRIP_FOOD_KM = 5;

type MaybePt = { lat?: number | null; lng?: number | null };
const located = (p: MaybePt): p is Pt => p.lat != null && p.lng != null;

/** The middle of a set of places (median, so one far outlier can't drag it to the coast). */
export function medianCentre(items: MaybePt[]): Pt | null {
  const pts = items.filter(located);
  if (!pts.length) return null;
  const mid = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  };
  return { lat: mid(pts.map((p) => p.lat)), lng: mid(pts.map((p) => p.lng)) };
}

/**
 * The stop's centre for the distance limit: the middle of the places fetched for it. Stored stop coordinates can be
 * rough (Tokyo's sat ~12 km west of the city centre, which made Sensō-ji look like a day trip), while the median of
 * everything searched "in <city>" can't be dragged off by a few far results. The stored point is only a fallback.
 */
export function stopCentre(places: MaybePt[], stored?: Pt | null): Pt | null {
  const located = places.filter((p) => p.lat != null && p.lng != null);
  return located.length >= 5 ? medianCentre(located) : (stored ?? medianCentre(located));
}

/** True when the place is inside the limit (places without coordinates are kept: we can't tell). */
export function withinReach(p: MaybePt, centre: Pt | null, maxKm = MAX_KM_FROM_CENTRE) {
  return !centre || !located(p) || km(centre, p) <= maxKm;
}

/** Splits fetched places into the ones days may use and the far ones (day trips). */
export function splitByReach<T extends MaybePt>(places: T[], centre: Pt | null, maxKm = MAX_KM_FROM_CENTRE) {
  const near: T[] = [];
  const far: T[] = [];
  for (const p of places) (withinReach(p, centre, maxKm) ? near : far).push(p);
  return { near, far };
}

export function nearMap(places: Map<string, VettedPlace>, centre: Pt | null, maxKm = MAX_KM_FROM_CENTRE) {
  return new Map([...places].filter(([, p]) => withinReach(p, centre, maxKm)));
}

/** Travel minutes from the stop's centre, for labelling day trips. */
export function minutesFrom(centre: Pt | null, p: MaybePt): number | null {
  return travelHint(centre, p)?.minutes ?? null;
}

export function hopMinutes(a: MaybePt, b: MaybePt): number {
  return travelHint(a, b)?.minutes ?? 0;
}

// ───────────── final check: no long hops inside a day ─────────────

export type HopItem = MaybePt & { place_id?: string | null; day_index: number; sort_order: number; category?: string | null };
export type HopFix = { day_index: number; removed: string; added: string | null; minutes: number };

/**
 * Checks every day in order; where a hop is longer than `maxMin`, replaces the movable stop that sits farther from
 * the day's middle with the best unused place of the same kind that keeps the hops short. Returns the new list of
 * movable items plus what changed. `fixed` items (locked cards, tours) are never moved.
 */
export function fixLongHops<T extends HopItem>(opts: {
  movable: T[];
  fixed: HopItem[];
  pool: VettedPlace[];
  used: Set<string>;
  kindOf: (category: string | null | undefined) => string;
  placeKind: (p: VettedPlace) => string;
  toItem: (p: VettedPlace, replacing: T) => T;
  maxMin?: number;
}): { items: T[]; fixes: HopFix[]; dropped: T[] } {
  const maxMin = opts.maxMin ?? MAX_HOP_MIN;
  let items = [...opts.movable];
  const used = new Set(opts.used);
  const fixes: HopFix[] = [];
  const dropped: T[] = [];
  const days = [...new Set(items.map((i) => i.day_index))];

  for (const day of days) {
    for (let guard = 0; guard < 12; guard++) {
      const dayItems = [...items.filter((i) => i.day_index === day), ...opts.fixed.filter((i) => i.day_index === day)].sort(
        (a, b) => a.sort_order - b.sort_order,
      );
      const pts = dayItems.filter(located);
      let bad: [HopItem, HopItem] | null = null;
      for (let i = 1; i < pts.length; i++) if (hopMinutes(pts[i - 1], pts[i]) > maxMin) { bad = [pts[i - 1], pts[i]]; break; }
      if (!bad) break;

      const middle = medianCentre(pts);
      const movableEnds = bad.filter((x) => items.includes(x as T)) as T[];
      if (!movableEnds.length) break; // both ends are locked/tours: leave the traveller's choice alone
      const victim = movableEnds.sort((a, b) => (middle ? km(middle, b as Pt) - km(middle, a as Pt) : 0))[0];
      const others = pts.filter((p) => p !== victim);
      const kind = opts.kindOf(victim.category);
      const fits = (p: VettedPlace) => {
        if (!located(p) || used.has(p.place_id)) return false;
        const probe = [...others, { lat: p.lat, lng: p.lng, day_index: day, sort_order: victim.sort_order } as HopItem].sort((a, b) => a.sort_order - b.sort_order);
        for (let i = 1; i < probe.length; i++) if (hopMinutes(probe[i - 1], probe[i]) > maxMin) return false;
        return true;
      };
      const byCloseness = (a: VettedPlace, b: VettedPlace) => (middle ? km(middle, a as Pt) - km(middle, b as Pt) : 0);
      const swap = opts.pool.filter((p) => opts.placeKind(p) === kind && fits(p)).sort(byCloseness)[0] ?? null;
      const minutes = hopMinutes(bad[0], bad[1]);
      if (swap) {
        used.add(swap.place_id);
        const replacement = opts.toItem(swap, victim);
        items = items.map((i) => (i === victim ? replacement : i));
        fixes.push({ day_index: day, removed: victim.place_id ?? "", added: swap.place_id, minutes });
      } else {
        items = items.filter((i) => i !== victim);
        dropped.push(victim);
        fixes.push({ day_index: day, removed: victim.place_id ?? "", added: null, minutes });
      }
    }
  }
  return { items, fixes, dropped };
}

/** The planner's kind of stop for a saved card's category (same groups as the rules engine's roles). */
export function kindOfCategory(category: string | null | undefined): "breakfast" | "food" | "night" | "sight" {
  const c = (category ?? "").toLowerCase();
  if (/café|cafe|breakfast|brunch|bakery|coffee/.test(c)) return "breakfast";
  if (/bar|nightlife|pub|wine|club/.test(c)) return "night";
  if (/food|restaurant|lunch|dinner/.test(c)) return "food";
  return "sight";
}

/** Longest hop (minutes) inside any day, for checks and reports. */
export function longestHop(items: HopItem[]): number {
  let worst = 0;
  for (const day of new Set(items.map((i) => i.day_index))) {
    const pts = items.filter((i) => i.day_index === day && located(i)).sort((a, b) => a.sort_order - b.sort_order);
    for (let i = 1; i < pts.length; i++) worst = Math.max(worst, hopMinutes(pts[i - 1], pts[i]));
  }
  return worst;
}
