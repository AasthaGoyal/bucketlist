/**
 * Public travel guide pages (/guides/[country]): pure helpers for the text, regions, related guides and SEO strings.
 * No fetching here, so everything is unit-tested.
 */
import { COUNTRIES, type Country } from "./destinations";
import { SCENIC_ROUTES } from "./scenic-routes";
import { INSPO } from "../inspiration";
import { bestLabel, type ClimateSummary } from "../climate";

export const SITE_URL = "https://www.mybucketlist.travel";

export const REGIONS = ["Europe", "Africa & Middle East", "Asia", "Americas & Oceania"] as const;
export type Region = (typeof REGIONS)[number];

const REGION_OF: Record<string, Region> = {};
for (const id of ["switzerland", "france", "italy", "spain", "portugal", "germany", "austria", "netherlands", "belgium", "uk", "ireland", "greece", "croatia", "czechia", "hungary", "poland", "norway", "sweden", "denmark", "iceland", "finland", "turkey"]) REGION_OF[id] = "Europe";
for (const id of ["morocco", "egypt", "uae", "south-africa", "kenya"]) REGION_OF[id] = "Africa & Middle East";
for (const id of ["india", "thailand", "vietnam", "indonesia", "japan", "south-korea", "singapore", "sri-lanka", "maldives", "nepal"]) REGION_OF[id] = "Asia";
for (const id of ["usa", "canada", "mexico", "peru", "brazil", "argentina", "australia", "new-zealand"]) REGION_OF[id] = "Americas & Oceania";

export function regionOf(c: Country): Region {
  return REGION_OF[c.id] ?? "Americas & Oceania";
}

export function guideCountry(id: string): Country | null {
  return COUNTRIES.find((c) => c.id === id) ?? null;
}

export function countriesByRegion(): { region: Region; countries: Country[] }[] {
  return REGIONS.map((region) => ({ region, countries: COUNTRIES.filter((c) => regionOf(c) === region) }));
}

/** Great-circle distance in km. */
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The nearest other countries in the same region (for "Plan nearby too" links). */
export function relatedCountries(c: Country, n = 3): Country[] {
  const same = COUNTRIES.filter((x) => x.id !== c.id && regionOf(x) === regionOf(c));
  const pool = same.length >= n ? same : COUNTRIES.filter((x) => x.id !== c.id);
  return [...pool].sort((a, b) => km(c, a) - km(c, b)).slice(0, n);
}

/** Where the weather is measured: the gateway city, else the country's centre. */
export function climatePoint(c: Country) {
  const g = c.highlights.find((h) => h.name === c.gateway);
  return g ? { name: g.name, lat: g.lat, lng: g.lng } : { name: c.name, lat: c.lat, lng: c.lng };
}

export const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** Best months: from the measured climate when we have it, else the hand-picked months in INSPO. */
export function bestMonthsFor(c: Country, climate: Pick<ClimateSummary, "best"> | null): number[] {
  return climate?.best.length ? climate.best : (INSPO[c.id]?.best ?? []);
}

/** "Best: Apr–May, Oct–Nov. Busiest: Jul–Aug." */
export function timingSentence(c: Country, climate: Pick<ClimateSummary, "best" | "shoulder"> | null): string {
  const parts: string[] = [];
  const best = bestMonthsFor(c, climate);
  if (best.length) parts.push(`Best weather: ${bestLabel(best)}.`);
  if (climate?.shoulder.length) parts.push(`Best value: ${bestLabel(climate.shoulder)}.`);
  if (c.busy.length) parts.push(`Busiest: ${bestLabel(c.busy)}.`);
  return parts.join(" ");
}

/** The suggested route for the ideal number of days: top places in order, until the days run out. */
export function suggestedRoute(c: Country) {
  const route: { name: string; days: number }[] = [];
  let left = c.days.ideal;
  // start at the gateway, then the rest in guide order
  const ordered = [...c.highlights].sort((a, b) => (a.name === c.gateway ? -1 : b.name === c.gateway ? 1 : 0));
  for (const h of ordered) {
    if (left <= 0) break;
    const d = Math.min(h.days, left);
    route.push({ name: h.name, days: d });
    left -= d;
  }
  if (left > 0 && route.length) route[0].days += left; // spare days go to the first stop
  return route;
}

export function scenicRoutesIn(c: Country) {
  return SCENIC_ROUTES.filter((r) => r.countries.includes(c.iso2));
}

export function guideTitle(c: Country) {
  return `${c.name} travel guide: best time to visit, cost per day & top places`;
}

export function guideDescription(c: Country, climate: Pick<ClimateSummary, "best"> | null) {
  const best = bestMonthsFor(c, climate);
  const bits = [
    `Plan ${c.name}: ideal ${c.days.ideal} days`,
    `from ${usd(c.dailyUsd[0])}/day`,
    best.length ? `best ${bestLabel(best)}` : null,
  ].filter(Boolean);
  const places = c.highlights.slice(0, 3).map((h) => h.name).join(", ");
  return `${bits.join(" · ")}. Top places: ${places}. Weather month by month, daily budgets and a day-by-day plan.`;
}

/** "Plan this trip" goes straight into the planner with this country added (no sign-up needed to start). */
export function planHref(c: Country) {
  return `/explore?add=${encodeURIComponent(c.id)}`;
}

export type Faq = { q: string; a: string };

/** How pricey a country feels, from the comfortable-style daily budget (USD). */
export function priceLevel(c: Country): "budget-friendly" | "mid-range" | "expensive" {
  const comfy = c.dailyUsd[1];
  return comfy < 110 ? "budget-friendly" : comfy < 200 ? "mid-range" : "expensive";
}

/** Common questions people search for, answered from our own data (shown on the page and as FAQ structured data). */
export function guideFaqs(c: Country, climate: Pick<ClimateSummary, "best" | "shoulder"> | null): Faq[] {
  const faqs: Faq[] = [];
  const best = bestMonthsFor(c, climate);
  if (best.length) {
    faqs.push({
      q: `What is the best time to visit ${c.name}?`,
      a: `${timingSentence(c, climate)} ${c.busy.length ? "Book stays early for the busy months." : ""}`.trim(),
    });
  }
  faqs.push({
    q: `How many days do you need in ${c.name}?`,
    a: `About ${c.days.ideal} days is ideal for a first trip. ${c.days.min} days covers the highlights at a fast pace, and ${c.days.max} days lets you slow down and add more places.`,
  });
  const level = priceLevel(c);
  faqs.push({
    q: `Is ${c.name} expensive to visit?`,
    a: `${c.name} is ${level === "expensive" ? "on the expensive side" : level === "mid-range" ? "mid-range" : "budget-friendly"}. Expect about ${usd(c.dailyUsd[0])} a day as a backpacker, ${usd(c.dailyUsd[1])} a day travelling comfortably and ${usd(c.dailyUsd[2])}+ a day for luxury, per person, covering stay, food, local transport and activities (approximate, flights not included).`,
  });
  const value = climate?.shoulder.filter((m) => !c.busy.includes(m)) ?? [];
  if (value.length) {
    faqs.push({
      q: `When is the cheapest time to visit ${c.name}?`,
      a: `${bestLabel(value)}: the weather is still good, but it's outside peak season, so there are fewer crowds and stays usually cost less.`,
    });
  }
  const top = c.highlights.slice(0, 4).map((h) => h.name);
  faqs.push({
    q: `What are the must-see places in ${c.name}?`,
    a: `Most travellers start with ${top.slice(0, -1).join(", ")}${top.length > 1 ? " and " : ""}${top[top.length - 1]}. ${c.highlights[0].name}: ${c.highlights[0].blurb.toLowerCase()}.`,
  });
  return faqs;
}
