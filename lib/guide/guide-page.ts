/**
 * Public travel guide pages (/guides/[country]): pure helpers for the text, regions, related guides and SEO strings.
 * No fetching here, so everything is unit-tested.
 */
import { inTravelOrder } from "./route-order";
import { COUNTRIES, type Country } from "./destinations";
import { SCENIC_ROUTES } from "./scenic-routes";
import { INSPO } from "../inspiration";
import { bestLabel, type ClimateSummary } from "../climate";

export const SITE_URL = "https://www.mybucketlist.travel";

/**
 * When each page's content last really changed: the sitemap's lastmod. Bump these by hand when you
 * change guide text or data (not on every deploy), so Google trusts the dates.
 */
export const CONTENT_UPDATED = {
  guides: "2026-11-27", // default for every /guides/[country] page and the /guides index
  home: "2026-12-25", // title, description, H1 with "bucket list", popular guides row
  explore: "2026-12-25", // title and description
  legal: "2026-12-08", // /terms
  privacy: "2026-12-26", // full policy: operator, contact, storage, your choices
  itineraries: "2026-12-25", // /guides/[country]/[n]-day-itinerary (flight time + door to door, airport note on every page; checked travel times 21, 22 and 24 Dec)
  cities: "2026-11-29", // /guides/[country]/[city]
} as const;
/** Per-country overrides when only one guide changed, e.g. { japan: "2026-12-05" }. */
export const GUIDE_UPDATED: Record<string, string> = Object.fromEntries([
  // 21 Dec 2026: routes put in travel order (the 16 whose order changed), and Turkey's title and heading
  ...["argentina", "belgium", "canada", "croatia", "france", "germany", "greece", "italy", "japan", "mexico", "morocco", "new-zealand", "portugal", "south-africa", "switzerland", "vietnam", "turkey"].map((id) => [id, "2026-12-21"]),
]);
/** City pages (by path) whose text changed after CONTENT_UPDATED.cities, e.g. a checked "Getting there" time. */
export const CITY_UPDATED: Record<string, string> = Object.fromEntries(
  [
    ...["italy/florence", "italy/venice", "italy/amalfi-coast", "japan/kyoto", "japan/hakone", "japan/nara", "new-zealand/milford-sound"].map((p) => [`/guides/${p}`, "2026-12-21"]),
    // 25 Dec 2026: their "Getting there" flights now show flight time and door to door
    ...["new-zealand/queenstown", "new-zealand/wellington", "new-zealand/abel-tasman"].map((p) => [`/guides/${p}`, "2026-12-25"]),
  ],
);

export function guideUpdated(id: string): string {
  return GUIDE_UPDATED[id] ?? CONTENT_UPDATED.guides;
}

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

function nearest(c: Country, n: number): Country[] {
  const same = COUNTRIES.filter((x) => x.id !== c.id && regionOf(x) === regionOf(c));
  const pool = same.length >= n ? same : COUNTRIES.filter((x) => x.id !== c.id);
  return [...pool].sort((a, b) => km(c, a) - km(c, b)).slice(0, n);
}

/**
 * The nearest other countries in the same region (for the "Nearby guides" links). A guide that is nobody's nearest
 * (Turkey: its centre is far into Anatolia) would get no link from any other guide, so it's added to the lists of
 * its own two nearest guides: every guide is linked from at least two others (weekly report, 24 Dec 2026).
 */
export function relatedCountries(c: Country, n = 3): Country[] {
  const linked = new Set(COUNTRIES.flatMap((x) => nearest(x, n).map((y) => y.id)));
  const orphans = COUNTRIES.filter((x) => !linked.has(x.id) && nearest(x, 2).some((y) => y.id === c.id));
  return [...nearest(c, n), ...orphans];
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

export type SeasonSummary = { label: string; name: string | null; high: number; low: number; rainyDays: number; best: boolean; busy: boolean };

/**
 * "Season by season" on guide pages: the year in four 3-month blocks from the 10-year monthly averages
 * (average high / low and rainy days across the block). Season names only outside the tropics (and flipped in the
 * southern hemisphere); in the tropics the months speak for themselves.
 */
export function seasonSummaries(normals: Pick<ClimateSummary, "normals">["normals"], lat: number, best: number[], busy: number[]): SeasonSummary[] {
  if (normals.length !== 12) return [];
  const blocks = [
    { months: [11, 0, 1], label: "Dec–Feb", north: "Winter", south: "Summer" },
    { months: [2, 3, 4], label: "Mar–May", north: "Spring", south: "Autumn" },
    { months: [5, 6, 7], label: "Jun–Aug", north: "Summer", south: "Winter" },
    { months: [8, 9, 10], label: "Sep–Nov", north: "Autumn", south: "Spring" },
  ];
  const tropics = Math.abs(lat) < 23.5;
  const mean = (xs: number[]) => Math.round(xs.reduce((s, x) => s + x, 0) / xs.length);
  return blocks.map((b) => {
    const ns = b.months.map((m) => normals[m]);
    return {
      label: b.label,
      name: tropics ? null : lat < 0 ? b.south : b.north,
      high: mean(ns.map((n) => n.high)),
      low: mean(ns.map((n) => n.low)),
      rainyDays: mean(ns.map((n) => n.rainyDays)),
      best: b.months.filter((m) => best.includes(m)).length >= 2,
      busy: b.months.filter((m) => busy.includes(m)).length >= 2,
    };
  });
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

/**
 * The suggested route for the ideal number of days: top places in popularity order, each for its own suggested
 * days, until the days run out; then put in travel order (route-order.ts), so the route never doubles back.
 * Days left over are NOT piled onto one stop (that made Rio show 8 days on the Brazil guide while "Top places"
 * said 4); see spareDays().
 */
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
  return inTravelOrder(c.id, route);
}

/** Ideal days not covered by the guide's places: free days to slow down or add places. */
export function spareDays(c: Country) {
  return Math.max(0, c.days.ideal - suggestedRoute(c).reduce((s, r) => s + r.days, 0));
}

export function scenicRoutesIn(c: Country) {
  return SCENIC_ROUTES.filter((r) => r.countries.includes(c.iso2));
}

/** Google shows about 60 characters of a title, so use the longest wording that fits (no brand suffix: Google adds the site name). */
export const SEO_TITLE_MAX = 60;
/** Google shows about 160 characters of a description; much shorter wastes the space. */
export const SEO_DESC_MIN = 120;
export const SEO_DESC_MAX = 160;

/** The name in a guide's title and heading, where searchers use a different name than ours (Türkiye → "Turkey"). */
const HEADING_NAME: Record<string, string> = { turkey: "Turkey (Türkiye)" };
export const guideHeadingName = (c: Country) => HEADING_NAME[c.id] ?? c.name;

export function guideTitle(c: Country) {
  const name = guideHeadingName(c);
  const options = [
    `${name} travel guide: best time to visit & cost per day`,
    `${name} travel guide: best time & cost per day`,
    `${name} travel guide: when to go & costs`,
  ];
  return options.find((t) => t.length <= SEO_TITLE_MAX) ?? options.at(-1)!;
}

export function guideDescription(c: Country, climate: Pick<ClimateSummary, "best"> | null) {
  const best = bestMonthsFor(c, climate);
  const bits = [
    `Plan ${c.name}: ideal ${c.days.ideal} days`,
    `from ${usd(c.dailyUsd[0])}/day`,
    best.length ? `best ${bestLabel(best)}` : null,
  ].filter(Boolean);
  const tails = [
    "Weather month by month, daily budgets and a day-by-day plan.",
    "Month-by-month weather, budgets and a day-by-day plan.",
    "Weather, budgets and a day-by-day plan.",
    "Weather and budgets.",
  ];
  // most places + longest tail that still fits Google's ~160 characters
  for (const n of [3, 2, 1]) {
    const places = c.highlights.slice(0, n).map((h) => h.name).join(", ");
    for (const tail of tails) {
      const d = `${bits.join(" · ")}. Top places: ${places}. ${tail}`;
      if (d.length <= SEO_DESC_MAX) return d;
    }
  }
  return `${bits.join(" · ")}.`;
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
