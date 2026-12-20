/**
 * Pure logic for the Explore page: destinations → trip stops ("legs"), totals, schedule and warnings.
 */
import type { Tiers } from "./guide/destinations";
import { COUNTRIES } from "./guide/destinations";
import { flag, getGuide, hitBusy, hitDailyUsd, hitDays, tierIndex, type BudgetTier } from "./guide/search";
import { MONTHS, type ClimateSummary } from "./climate";
import { orderRoute, type Pt } from "./route";
import { ROUTE_ORDER } from "./guide/route-order";

export type GeoPlace = { name: string; country: string; iso2: string; lat: number; lng: number };

export type Destination = {
  key: string;
  source: { type: "guide"; id: string } | { type: "geo"; place: GeoPlace };
  tier: BudgetTier;
  /** For a single place (city / geocoded): number of days. */
  days: number;
  /** For a country: days per highlight name (0 = not picked). */
  picks: Record<string, number>;
  /** For a country: places the user added that aren't in the guide's list. */
  extras?: ExtraPlace[];
};

export type ExtraPlace = { name: string; lat: number; lng: number; days: number };

/** A place inside a country card (guide highlight or user-added), as shown in the checklist. */
export type CountryPlace = {
  name: string;
  lat: number;
  lng: number;
  blurb: string;
  suggestedDays: number;
  days: number; // 0 = not picked
  extra: boolean;
  dailyUsd: Tiers | null;
  busy: number[] | null;
};

export type Leg = {
  key: string;
  destKey: string;
  name: string;
  country: string;
  iso2: string;
  flag: string;
  lat: number;
  lng: number;
  days: number;
  dailyUsd: number | null; // per person per day at the chosen tier; null when unknown
  busy: number[];
  notes: Partial<Record<number, string>>;
};

export function climateKey(lat: number, lng: number) {
  return `${lat.toFixed(1)},${lng.toFixed(1)}`;
}

/** Create a destination with sensible defaults (country: pick top places up to the ideal length). */
export function newDestination(source: Destination["source"], tier: BudgetTier): Destination {
  const key = `${source.type === "guide" ? source.id : `geo-${source.place.lat},${source.place.lng}`}-${Date.now().toString(36)}`;
  if (source.type === "geo") return { key, source, tier, days: 3, picks: {} };
  const hit = getGuide(source.id);
  if (!hit) return { key, source, tier, days: 3, picks: {} };
  if (hit.type === "place") return { key, source, tier, days: hit.place.days, picks: {} };
  const picks: Record<string, number> = {};
  let total = 0;
  for (const h of hit.country.highlights) {
    const take = total < hit.country.days.ideal && total + h.days <= hit.country.days.ideal + 1;
    picks[h.name] = take ? h.days : 0;
    if (take) total += h.days;
  }
  if (total === 0 && hit.country.highlights[0]) picks[hit.country.highlights[0].name] = hit.country.highlights[0].days;
  return { key, source, tier, days: hit.country.days.ideal, picks };
}

function tierValue(t: Tiers | null, tier: BudgetTier) {
  return t ? t[tierIndex(tier)] : null;
}

/**
 * The place a country's route starts from when nothing comes before it: the first picked place in the guide's
 * travel order (route-order.ts), so the planner and the guide agree (Amalfi Coast → Rome → Florence, not
 * Rome → Amalfi Coast → back north), else the country's arrival city.
 */
export function startPlaceName(d: Destination): string | null {
  if (d.source.type !== "guide") return null;
  const hit = getGuide(d.source.id);
  if (!hit || hit.type !== "country") return null;
  return ROUTE_ORDER[hit.country.id]?.find((name) => (d.picks[name] ?? 0) > 0) ?? hit.country.gateway ?? null;
}

/** Where the route through a destination starts: the previous stop, else startPlaceName(). */
export function entryPoint(d: Destination, from?: Pt | null): Pt | null {
  if (from) return from;
  if (d.source.type !== "guide") return null;
  const hit = getGuide(d.source.id);
  if (!hit || hit.type !== "country") return null;
  const name = startPlaceName(d);
  const g = hit.country.highlights.find((h) => h.name === name);
  return g ? { lat: g.lat, lng: g.lng } : null;
}

/** All places of a country card (guide + added), in travel order from the entry point. */
export function countryPlaces(d: Destination, from?: Pt | null): CountryPlace[] {
  if (d.source.type !== "guide") return [];
  const hit = getGuide(d.source.id);
  if (!hit || hit.type !== "country") return [];
  const places: CountryPlace[] = [
    ...hit.country.highlights.map((h) => ({
      name: h.name, lat: h.lat, lng: h.lng, blurb: h.blurb, suggestedDays: h.days, days: d.picks[h.name] ?? 0,
      extra: false, dailyUsd: h.dailyUsd ?? null, busy: h.busy ?? null,
    })),
    ...(d.extras ?? []).map((e) => ({
      name: e.name, lat: e.lat, lng: e.lng, blurb: "Added by you", suggestedDays: 2, days: e.days, extra: true, dailyUsd: null, busy: null,
    })),
  ];
  const start = entryPoint(d, from);
  // Order the picked places as a route; unpicked ones follow, nearest-first from the route's end.
  const picked = orderRoute(places.filter((p) => p.days > 0), start);
  const rest = orderRoute(places.filter((p) => p.days === 0), picked[picked.length - 1] ?? start);
  return [...picked, ...rest];
}

/**
 * Trip legs for a destination, in travel order.
 * @param from the last leg of the previous destination, so the route continues from there
 */
export function destLegs(d: Destination, from?: Pt | null): Leg[] {
  if (d.source.type === "geo") {
    const p = d.source.place;
    const country = COUNTRIES.find((c) => c.iso2 === p.iso2.toUpperCase());
    return [{
      key: `${d.key}:${p.name}`, destKey: d.key, name: p.name, country: p.country, iso2: p.iso2, flag: p.iso2 ? flag(p.iso2) : "📍",
      lat: p.lat, lng: p.lng, days: d.days,
      dailyUsd: tierValue(country?.dailyUsd ?? null, d.tier), busy: country?.busy ?? [], notes: country?.notes ?? {},
    }];
  }
  const hit = getGuide(d.source.id);
  if (!hit) return [];
  const c = hit.country;
  const base = { destKey: d.key, country: c.name, iso2: c.iso2, flag: flag(c.iso2), notes: c.notes ?? {} };
  if (hit.type === "place") {
    return [{ ...base, key: `${d.key}:${hit.place.name}`, name: hit.place.name, lat: hit.place.lat, lng: hit.place.lng, days: d.days,
      dailyUsd: tierValue(hitDailyUsd(hit), d.tier), busy: hitBusy(hit) }];
  }
  return countryPlaces(d, from)
    .filter((p) => p.days > 0)
    .map((p) => ({ ...base, key: `${d.key}:${p.name}`, name: p.name, lat: p.lat, lng: p.lng, days: p.days,
      dailyUsd: tierValue(p.dailyUsd ?? c.dailyUsd, d.tier), busy: p.busy ?? c.busy }));
}

/** Legs for the whole trip; each destination's route continues from where the previous one ended. */
export function tripLegs(dests: Destination[]): Leg[] {
  const out: Leg[] = [];
  for (const d of dests) {
    const prev = out[out.length - 1];
    out.push(...destLegs(d, prev ? { lat: prev.lat, lng: prev.lng } : null));
  }
  return out;
}

export function suggestedDays(d: Destination) {
  if (d.source.type === "geo") return { min: 2, ideal: 3, max: 5 };
  const hit = getGuide(d.source.id);
  return hit ? hitDays(hit) : { min: 2, ideal: 3, max: 5 };
}

export type Totals = { days: number; usd: number; unknownDays: number };

export function totals(legs: Leg[]): Totals {
  return legs.reduce(
    (t, l) => ({
      days: t.days + l.days,
      usd: t.usd + (l.dailyUsd ?? 0) * l.days,
      unknownDays: t.unknownDays + (l.dailyUsd == null ? l.days : 0),
    }),
    { days: 0, usd: 0, unknownDays: 0 },
  );
}

export type ScheduledLeg = Leg & { startDay: number; start: Date | null; months: number[] };

/** Lay legs out back-to-back from the start date; months each leg touches. */
export function schedule(legs: Leg[], startDate: string | null): ScheduledLeg[] {
  let day = 0;
  return legs.map((l) => {
    const startDay = day;
    day += l.days;
    if (!startDate) return { ...l, startDay, start: null, months: [] };
    const start = new Date(`${startDate}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() + startDay);
    const months = new Set<number>();
    for (let i = 0; i < l.days; i++) {
      const d = new Date(start);
      d.setUTCDate(d.getUTCDate() + i);
      months.add(d.getUTCMonth());
    }
    return { ...l, startDay, start, months: [...months] };
  });
}

export type Warning = { legKey: string; kind: "warn" | "value" | "peak"; text: string };

/**
 * Notes for each month a leg touches:
 * - warn: the weather isn't good then (not best or shoulder), or the guide has a heads-up
 * - value: shoulder season, good weather with lower prices
 * - peak: busiest & priciest, book early
 */
export function warnings(sched: ScheduledLeg[], climates: Record<string, ClimateSummary | undefined>): Warning[] {
  const out: Warning[] = [];
  for (const l of sched) {
    const climate = climates[climateKey(l.lat, l.lng)];
    for (const m of l.months) {
      const note = l.notes[m];
      const label = climate?.labels[m];
      const n = climate?.normals[m];
      const weather = label && n ? `${label.emoji} ${label.word.toLowerCase()}, ~${Math.round(n.low)}–${Math.round(n.high)}°C` : "";
      const where = `${l.flag} ${l.name} in ${MONTHS[m]}`;
      const goodWeather = !!climate && (climate.best.includes(m) || climate.shoulder.includes(m));

      if (climate && !goodWeather) {
        out.push({ legKey: l.key, kind: "warn", text: `${where}: ${[weather, note].filter(Boolean).join(" · ")} (best: ${climate.bestLabel})` });
        continue;
      }
      if (note) out.push({ legKey: l.key, kind: "warn", text: `${where}: ${note}` });
      if (climate?.shoulder.includes(m)) {
        out.push({ legKey: l.key, kind: "value", text: `${where}: shoulder season, still ${weather || "good weather"} with fewer crowds & lower prices` });
      } else if (climate?.peak.includes(m)) {
        out.push({ legKey: l.key, kind: "peak", text: `${where}: peak season, great weather but busiest & priciest; book early` });
      }
    }
  }
  return out;
}
