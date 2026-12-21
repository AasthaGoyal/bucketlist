/**
 * Itinerary pages (/guides/[country]/[n]-day-itinerary): pure helpers, unit-tested.
 * Everything comes from our own data: guide places + suggested days (destinations.ts), daily budgets,
 * travel-time estimates between places (transport.ts) and best months (climate, else INSPO).
 * Nothing here is invented: travel times and costs are the planner's estimates and are labelled as such.
 */
import { COUNTRIES, type Country, type Highlight, type Tiers } from "./destinations";
import { km, orderRoute } from "../route";
import { chosenOption, legBetween, type LegOption } from "../transport";
import { bestLabel, type ClimateSummary } from "../climate";
import { SEO_DESC_MAX, SEO_TITLE_MAX, bestMonthsFor, relatedCountries, usd, type Faq } from "./guide-page";
import { PAGE_OVERRIDES, pageKey } from "./itinerary-extras";

/** The 10 most-searched countries get itinerary pages (from the brief). */
export const ITINERARY_COUNTRY_IDS = ["japan", "italy", "thailand", "france", "spain", "greece", "switzerland", "vietnam", "portugal", "new-zealand"];

/** Trip lengths people search for. Each country gets the (up to) 3 that fit its range, closest to its ideal. */
const SEARCHED_LENGTHS = [3, 5, 7, 10, 14, 21];

export function hasItineraries(c: Country) {
  return ITINERARY_COUNTRY_IDS.includes(c.id);
}

export function itineraryLengths(c: Country): number[] {
  if (!hasItineraries(c)) return [];
  return SEARCHED_LENGTHS.filter((n) => n >= c.days.min && n <= c.days.max)
    .sort((a, b) => Math.abs(a - c.days.ideal) - Math.abs(b - c.days.ideal) || a - b)
    .slice(0, 3)
    .sort((a, b) => a - b);
}

export const itinerarySlug = (n: number) => `${n}-day-itinerary`;
export const itineraryPath = (c: Country, n: number) => `/guides/${c.id}/${itinerarySlug(n)}`;

export function parseItinerarySlug(c: Country, slug: string): number | null {
  const m = slug.match(/^(\d{1,2})-day-itinerary$/);
  const n = m ? Number(m[1]) : NaN;
  return itineraryLengths(c).includes(n) ? n : null;
}

export type PlannedStop = {
  place: Highlight;
  /** heading when it differs from the place name ("Te Anau and Milford Sound", "Back to Queenstown") */
  label?: string;
  /** where you sleep, when it isn't the place itself (Te Anau for Milford Sound); legs run to and from here */
  stayAt?: Base;
  /** a second visit to an earlier stop, e.g. to fly home from it */
  returning?: boolean;
  days: number;
  firstDay: number; // 1-based
  lastDay: number;
  /** how you get here from the previous stop (null for the first stop) */
  arrival: (LegOption & { from: string }) | null;
  /** the leg's other checked options (drive and bus to Rotorua), shown beside the chosen one */
  alternatives?: LegOption[];
};

export type ItineraryPlan = {
  country: Country;
  days: number;
  stops: PlannedStop[];
  /** per-person totals for [backpacker, comfortable, luxury], stays + food + activities + local transport */
  totals: Tiers;
  /** travel between cities, low–high estimate (not in totals) */
  travelUsd: [number, number];
  /** places from the guide that didn't fit */
  skipped: Highlight[];
  /** set when the route starts away from the gateway (fly in to `start`, home from `flyHomeFrom`) */
  openJaw: { start: string; flyInto?: string; flyHomeFrom: string } | null;
};

/** A town we stay in that isn't one of the guide's places. */
export type Base = { name: string; lat: number; lng: number };

/** Te Anau: the nearest town to Milford Sound, 2 h 30 by road (DOC), so the plans sleep here, not in Queenstown. */
const TE_ANAU: Base = { name: "Te Anau", lat: -45.4145, lng: 167.718 };

type FixedStop = { place: string; days: number; label?: string; stayAt?: Base; returning?: boolean };

/**
 * Hand-set day plans for pages where the automatic plan breaks on real travel times. New Zealand: Milford Sound is
 * about 4 h 30 from Queenstown each way (DOC), so every NZ page sleeps in Te Anau and ends back in Queenstown.
 */
const MILFORD_FINISH: FixedStop[] = [
  { place: "Queenstown", days: 2 },
  { place: "Milford Sound", days: 1, label: "Te Anau and Milford Sound", stayAt: TE_ANAU },
  { place: "Queenstown", days: 1, label: "Back to Queenstown", returning: true },
];
export const FIXED_PLANS: Record<string, FixedStop[]> = {
  "new-zealand/7": [{ place: "Auckland", days: 3 }, ...MILFORD_FINISH],
  "new-zealand/10": [{ place: "Auckland", days: 2 }, { place: "Rotorua", days: 2 }, { place: "Wellington", days: 2 }, ...MILFORD_FINISH],
  "new-zealand/14": [
    { place: "Auckland", days: 2 }, { place: "Bay of Islands", days: 2 }, { place: "Coromandel", days: 2 }, { place: "Rotorua", days: 2 }, { place: "Wellington", days: 2 },
    ...MILFORD_FINISH,
  ],
  // Rome → Amalfi → Florence meant a 6-hour day back up from the coast (florencetourism.org). Starting on the coast
  // (fly into Naples) and ending in Venice keeps every move to about 3 h 30 or less.
  "italy/10": [{ place: "Amalfi Coast", days: 3 }, { place: "Rome", days: 3 }, { place: "Florence", days: 2 }, { place: "Venice", days: 2 }],
  // Hiroshima and Miyajima don't fit into one day, so Tokyo gives up a day (20 Dec 2026 report).
  "japan/14": [
    { place: "Tokyo", days: 4 }, { place: "Hakone", days: 1 }, { place: "Kyoto", days: 4 }, { place: "Nara", days: 1 }, { place: "Osaka", days: 2 },
    { place: "Hiroshima", days: 2, label: "Hiroshima and Miyajima" },
  ],
  // Mont-Saint-Michel → Lyon is a bus plus a TGV, 5 h or more (Seat 61, Trainline), so the 10-day route skips the Mont.
  "france/10": [{ place: "Paris", days: 4 }, { place: "Lyon", days: 2 }, { place: "Provence", days: 2 }, { place: "Nice", days: 2 }],
};

/** Fixed plans that start away from the gateway: where to fly in and home from. */
const FIXED_OPEN_JAW: Record<string, NonNullable<ItineraryPlan["openJaw"]>> = {
  "italy/10": { start: "Amalfi Coast", flyInto: "Naples", flyHomeFrom: "Venice" },
};

/** Every stop's place name once, in order, for sentences (a returning stop isn't listed again). */
export const stopNames = (stops: PlannedStop[]) => stops.filter((s) => !s.returning).map((s) => s.place.name);

function finishPlan(c: Country, n: number, stops: PlannedStop[], openJaw: ItineraryPlan["openJaw"]): ItineraryPlan {
  const totals = [0, 1, 2].map((t) => stops.reduce((sum, s) => sum + (s.place.dailyUsd ?? c.dailyUsd)[t] * s.days, 0)) as Tiers;
  const travelUsd = stops.reduce<[number, number]>((r, s) => (s.arrival ? [r[0] + s.arrival.costUsd[0], r[1] + s.arrival.costUsd[1]] : r), [0, 0]);
  const skipped = c.highlights.filter((h) => !stops.some((s) => s.place.name === h.name));
  return { country: c, days: n, stops, totals, travelUsd, skipped, openJaw };
}

/**
 * Which places fit in `n` days: the gateway first, then the guide's places in order (most important first),
 * each for its suggested days; spare days go round-robin to the first stops. Then put in travel order.
 */
export function planItinerary(c: Country, n: number): ItineraryPlan {
  const fixed = FIXED_PLANS[pageKey(c.id, n)];
  if (fixed) {
    const route = fixed.map((f) => {
      const place = c.highlights.find((h) => h.name === f.place);
      if (!place) throw new Error(`FIXED_PLANS ${c.id}/${n}: no place "${f.place}"`);
      return { ...f, place };
    });
    if (route.reduce((sum, r) => sum + r.days, 0) !== n) throw new Error(`FIXED_PLANS ${c.id}/${n}: days don't add up to ${n}`);
    return finishPlan(c, n, toStops(c, route), FIXED_OPEN_JAW[pageKey(c.id, n)] ?? null);
  }
  const ordered = [...c.highlights].sort((a, b) => (a.name === c.gateway ? -1 : b.name === c.gateway ? 1 : 0));
  const picked: { place: Highlight; days: number }[] = [];
  let left = n;
  for (const h of ordered) {
    if (left <= 0) break;
    if (LEAVE_OUT[c.id]?.includes(h.name)) continue;
    if (h.days > left && picked.length) continue; // doesn't fit: try a shorter one
    const d = Math.min(h.days, left);
    picked.push({ place: h, days: d });
    left -= d;
  }
  for (let i = 0; left > 0 && picked.length; i = (i + 1) % picked.length, left--) picked[i].days += 1;

  const gateway = picked.find((p) => p.place.name === c.gateway)?.place ?? picked[0]?.place;
  let stops = toStops(c, travelOrder(picked, gateway));
  let openJaw: ItineraryPlan["openJaw"] = null;
  const alt = OPEN_JAW[c.id];
  const altStart = alt && picked.find((p) => p.place.name === alt.start)?.place;
  if (alt && altStart && longestLegMin(stops) > OPEN_JAW_AFTER_MIN) {
    const other = toStops(c, travelOrder(picked, altStart));
    if (longestLegMin(other) < longestLegMin(stops)) {
      stops = other;
      openJaw = { start: alt.start, flyHomeFrom: alt.flyHomeFrom };
    }
  }

  return finishPlan(c, n, stops, openJaw);
}

/** The longest single travel leg, in minutes. */
export const longestLegMin = (stops: PlannedStop[]) => Math.max(0, ...stops.map((s) => s.arrival?.durationMin ?? 0));

/**
 * Countries where, if the usual route from the gateway has a leg over 5 hours, starting at the other end works
 * better (fly in to one city and home from another). Portugal: Porto → Lisbon & Sintra → Algarve, home from Faro,
 * instead of a near 6-hour train from the Algarve back up to Porto.
 */
export const OPEN_JAW: Record<string, { start: string; flyHomeFrom: string }> = {
  portugal: { start: "Porto", flyHomeFrom: "Faro" },
};
const OPEN_JAW_AFTER_MIN = 300;

/**
 * Places left out of the ready-made itineraries because they're a detour, not on the one-way route. Vietnam: Sapa
 * is a return trip from Hanoi (the direct Sapa → Ha Long bus is about 8 hours), so the itinerary skips it.
 */
export const LEAVE_OUT: Record<string, string[]> = {
  vietnam: ["Sapa"],
};

function toStops(c: Country, route: ({ place: Highlight; days: number } & Omit<FixedStop, "place" | "days">)[]): PlannedStop[] {
  let day = 1;
  const sleep = (p: (typeof route)[number]) => p.stayAt ?? p.place;
  return route.map((p, i) => {
    const prev = route[i - 1];
    let alternatives: LegOption[] | undefined;
    const arrival = prev
      ? (() => {
          const a = sleep(prev);
          const b = sleep(p);
          const leg = legBetween({ name: a.name, lat: a.lat, lng: a.lng, iso2: c.iso2 }, { name: b.name, lat: b.lat, lng: b.lng, iso2: c.iso2 });
          const chosen = chosenOption(leg);
          const others = leg.options.filter((o) => o.id !== chosen.id && o.verified);
          if (others.length) alternatives = others;
          return { ...chosen, from: a.name };
        })()
      : null;
    const s: PlannedStop = {
      place: p.place, days: p.days, firstDay: day, lastDay: day + p.days - 1, arrival, ...(alternatives && { alternatives }),
      ...(p.label ? { label: p.label } : {}), ...(p.stayAt ? { stayAt: p.stayAt } : {}), ...(p.returning ? { returning: true } : {}),
    };
    day += p.days;
    return s;
  });
}

/** A 1-day place this close to a bigger stop is visited from it (Sintra from Lisbon, Milford Sound from Queenstown). */
export const DAY_TRIP_KM = 90;

/**
 * Travel order: the bigger stops by shortest path from the gateway, then each short side trip right after
 * the first base it's close to, so the route never doubles back for a one-day place.
 */
function travelOrder(picked: { place: Highlight; days: number }[], gateway: Highlight | undefined) {
  const isBase = (p: { place: Highlight; days: number }) => p.days > 1 || p.place.name === gateway?.name;
  const near = (a: Highlight, b: Highlight) => km(a, b) <= DAY_TRIP_KM;
  const sideTrips = picked.filter((p) => !isBase(p) && picked.some((b) => b !== p && isBase(b) && near(p.place, b.place)));
  const bases = picked.filter((p) => !sideTrips.includes(p));
  const ordered = orderRoute(bases.map((p) => ({ ...p, lat: p.place.lat, lng: p.place.lng })), gateway ? { lat: gateway.lat, lng: gateway.lng } : null);
  const out: typeof ordered = [];
  const placed = new Set<string>();
  for (const b of ordered) {
    out.push(b);
    for (const s of sideTrips) {
      if (!placed.has(s.place.name) && near(s.place, b.place)) {
        out.push({ ...s, lat: s.place.lat, lng: s.place.lng });
        placed.add(s.place.name);
      }
    }
  }
  return out;
}

const listNames = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** The page-specific part of the intro: what this length covers and what longer/shorter trips change. */
export function routeSentence(plan: ItineraryPlan): string {
  const names = stopNames(plan.stops);
  const base = `This ${plan.days}-day ${plan.country.name} itinerary covers ${listNames(names)}`;
  if (plan.skipped.length) return `${base}. With more time you could add ${listNames(plan.skipped.slice(0, 3).map((h) => h.name))}.`;
  return `${base}: every top place in our ${plan.country.name} guide, at an easier pace.`;
}

export function itineraryTitle(c: Country, n: number) {
  const custom = PAGE_OVERRIDES[pageKey(c.id, n)]?.title;
  if (custom) return custom;
  const options = [
    `${c.name} ${n}-day itinerary: route, costs & best time`,
    `${c.name} ${n}-day itinerary: route & costs`,
    `${c.name} in ${n} days: itinerary`,
  ];
  return options.find((t) => t.length <= SEO_TITLE_MAX) ?? options.at(-1)!;
}

export function itineraryDescription(plan: ItineraryPlan, climate: Pick<ClimateSummary, "best"> | null) {
  const c = plan.country;
  const best = bestMonthsFor(c, climate);
  const custom = PAGE_OVERRIDES[pageKey(c.id, plan.days)]?.description;
  if (custom) return custom(plan, best.length ? bestLabel(best) : null);
  const head = `${plan.days} days in ${c.name}`;
  const cost = `from ${usd(plan.totals[0])} per person`;
  const when = best.length ? `best ${bestLabel(best)}` : null;
  for (const k of [plan.stops.length, 4, 3, 2]) {
    const names = stopNames(plan.stops).slice(0, k).join(", ");
    for (const tail of ["Day-by-day route, travel times and three budget levels.", "Day-by-day route and budgets.", "Day-by-day route."]) {
      const d = `${head}: ${names}. ${[cost, when].filter(Boolean).join(", ")}. ${tail}`;
      if (d.length <= SEO_DESC_MAX) return d;
    }
  }
  return `${head}, ${cost}. Day-by-day route.`;
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * Months (0-based) as words in calendar order, joined with "and": [4, 9] → "May and October". A run across
 * New Year starts in December: "December, January and February".
 */
export function monthsInWords(months: number[]): string {
  const m = [...new Set(months)].sort((a, b) => a - b);
  if (m.length > 1 && m.includes(0) && m.includes(11)) {
    // a run across New Year: start after the biggest gap inside the year
    let start = 0;
    let gap = -1;
    m.forEach((x, i) => {
      const next = m[(i + 1) % m.length] + (i === m.length - 1 ? 12 : 0);
      if (next - x > gap) [gap, start] = [next - x, (i + 1) % m.length];
    });
    m.push(...m.splice(0, start));
  }
  return listNames(m.map((x) => MONTH_NAMES[x]));
}

/** Real questions, answered from the same data as the page (also used as FAQPage structured data). */
export function itineraryFaqs(plan: ItineraryPlan, climate: Pick<ClimateSummary, "best" | "shoulder"> | null): Faq[] {
  const c = plan.country;
  const n = plan.days;
  const best = bestMonthsFor(c, climate);
  const custom = PAGE_OVERRIDES[pageKey(c.id, n)];
  const enough =
    custom?.enough ??
    (n < c.days.ideal
      ? `Yes for a first taste: ${n} days covers ${listNames(stopNames(plan.stops))}. We suggest ${c.days.ideal} days for a relaxed first trip.`
      : n === c.days.ideal
        ? `Yes: ${n} days is our suggested length for a relaxed first trip to ${c.name}.`
        : `Yes, it's more than our suggested ${c.days.ideal} days, so you can slow down and add more places.`);
  const faqs: Faq[] = [
    { q: `Is ${n} days enough for ${c.name}?`, a: enough },
    {
      q: `How much does a ${n}-day trip to ${c.name} cost?`,
      a: `About ${usd(plan.totals[0])} per person on a backpacker budget, ${usd(plan.totals[1])} comfortable and ${usd(plan.totals[2])} luxury, plus about ${usd(plan.travelUsd[0])}–${usd(plan.travelUsd[1])} for travel between places. Flights to ${c.name} aren't included. These are estimates.`,
    },
  ];
  if (best.length) {
    const busy = c.busy.length ? `; ${monthsInWords(c.busy)} ${c.busy.length > 1 ? "are the busiest months" : "is the busiest month"}, so book ahead then` : "";
    faqs.push({ q: `When is the best time for this ${c.name} itinerary?`, a: `${monthsInWords(best)} ${best.length > 1 ? "have" : "has"} the most comfortable weather${busy}.` });
  }
  for (const f of custom?.faqs ?? []) faqs.push({ q: f.q, a: f.a });
  return faqs;
}

/** "Similar trips": other lengths for this country, then the same length nearby. */
export function similarTrips(c: Country, n: number): { country: Country; days: number }[] {
  const same = itineraryLengths(c).filter((d) => d !== n).map((d) => ({ country: c, days: d }));
  const nearby = relatedCountries(c, 6)
    .filter(hasItineraries)
    .map((x) => {
      const lengths = itineraryLengths(x);
      const d = lengths.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a), lengths[0]);
      return { country: x, days: d };
    });
  return [...same, ...nearby].slice(0, 5);
}

export function allItineraryPages(): { country: Country; days: number }[] {
  return COUNTRIES.filter(hasItineraries).flatMap((c) => itineraryLengths(c).map((days) => ({ country: c, days })));
}
