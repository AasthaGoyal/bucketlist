/**
 * City / region pages (/guides/[country]/[city]): pure helpers, unit-tested.
 * Content is only what we can stand behind: our guide data (suggested days, blurb, budgets, busy months),
 * live 10-year weather, travel-time estimates from the planner, and (on the page) live top-rated Viator tours.
 * Started with Japan, Italy and New Zealand (the brief: show a sample before doing more countries).
 */
import type { Country, Highlight, Tiers } from "./destinations";
import { legBetween, type LegOption } from "../transport";
import { bestLabel, type ClimateSummary } from "../climate";
import { SEO_DESC_MAX, SEO_TITLE_MAX, usd } from "./guide-page";
import { planItinerary } from "./itineraries";

export const CITY_COUNTRY_IDS = ["japan", "italy", "new-zealand"];

export const citySlug = (name: string) =>
  name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function hasCityPages(c: Country) {
  return CITY_COUNTRY_IDS.includes(c.id);
}

export const cityPath = (c: Country, h: Highlight) => `/guides/${c.id}/${citySlug(h.name)}`;

export function cityBySlug(c: Country, slug: string): Highlight | null {
  if (!hasCityPages(c)) return null;
  return c.highlights.find((h) => citySlug(h.name) === slug) ?? null;
}

export function cityTiers(c: Country, h: Highlight): Tiers {
  return h.dailyUsd ?? c.dailyUsd;
}

export function cityBusy(c: Country, h: Highlight): number[] {
  return h.busy ?? c.busy;
}

/**
 * How most people arrive: from the stop before it on our route for the country's ideal length (in travel order),
 * else from the nearest other guide place. Null for the gateway city itself (that's where people fly in).
 */
export function cityArrival(c: Country, h: Highlight): { from: Highlight; options: LegOption[] } | null {
  if (h.name === c.gateway) return null;
  // From the closest place you'd already have seen on our ideal-length route (Florence from Rome, not from the coast);
  // places off that route come from their nearest guide place.
  const route = planItinerary(c, c.days.ideal).stops.map((s) => s.place);
  const i = route.findIndex((x) => x.name === h.name);
  const pool = i > 0 ? route.slice(0, i) : c.highlights.filter((x) => x.name !== h.name);
  const from = [...pool].sort((a, b) => dist(a, h) - dist(b, h))[0];
  if (!from) return null;
  const leg = legBetween({ name: from.name, lat: from.lat, lng: from.lng, iso2: c.iso2 }, { name: h.name, lat: h.lat, lng: h.lng, iso2: c.iso2 });
  return { from, options: leg.options.slice(0, 3) };
}

const dist = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => (a.lat - b.lat) ** 2 + (a.lng - b.lng) ** 2;

export function cityTitle(c: Country, h: Highlight) {
  const options = [
    `${h.name}, ${c.name}: how many days, weather & costs`,
    `${h.name} travel guide: days, weather & costs`,
    `${h.name}: how many days & when to go`,
  ];
  return options.find((t) => t.length <= SEO_TITLE_MAX) ?? options.at(-1)!;
}

export function cityDescription(c: Country, h: Highlight, climate: Pick<ClimateSummary, "best"> | null) {
  const best = climate?.best.length ? `best ${bestLabel(climate.best)}` : null;
  const facts = [`plan ${h.days} ${h.days === 1 ? "day" : "days"}`, `from ${usd(cityTiers(c, h)[0])}/day`, best].filter(Boolean).join(", ");
  for (const tail of [
    `Weather by month, getting there and top-rated tours in ${h.name}.`,
    "Weather by month, getting there and top-rated tours.",
    "Weather, getting there and tours.",
  ]) {
    const d = `${h.name}, ${c.name}: ${h.blurb}. ${facts[0].toUpperCase()}${facts.slice(1)}. ${tail}`;
    if (d.length <= SEO_DESC_MAX) return d;
  }
  return `${h.name}, ${c.name}: ${h.blurb}.`.slice(0, SEO_DESC_MAX);
}
