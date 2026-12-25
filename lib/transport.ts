/**
 * How to get between two stops: a scenic option (when a famous route links them) plus the fastest sensible option,
 * estimated from distance and country. All times/prices are approximate; live Swiss timetables can refine them.
 */
import { SCENIC_ROUTES, RAIL_PASSES, type ScenicRoute, type Station } from "./guide/scenic-routes";
import { km } from "./route";
import { fmtDuration } from "./itinerary";
import { knownLeg, type LocalPrice } from "./known-legs";
import { FALLBACK_RATES } from "./fx";

export type LegPlace = { name: string; lat: number; lng: number; iso2: string };

export type LegKind = "scenic" | "highspeed" | "train" | "ferry" | "flight" | "bus";

export type LegOption = {
  id: string;
  kind: LegKind;
  emoji: string;
  title: string; // "Luzern–Interlaken Express" / "Train"
  /** Door to door; used in every total. For flights it includes AIRPORT_MIN. */
  durationMin: number;
  /** Flights: time in the air, shown next to the door-to-door time so "Direct flight · 4 h 25" isn't read as flying time. */
  airMin?: number;
  costUsd: [number, number];
  changes: number | null;
  live: boolean;
  why?: string;
  seat?: string;
  reservation?: string;
  season?: string;
  routeId?: string;
  links: { label: string; url: string }[];
  /** Set when the time comes from a checked source (lib/known-legs.ts or a checked scenic route), not the distance formula. */
  verified?: { sources: string[]; checked: string; priceChecked: boolean };
  /** The time is the fastest service ("from 3 h 23"); typical journeys take longer. */
  fromOnly?: boolean;
  /** The sourced fare in local currency, e.g. "¥1,280". */
  priceLocal?: string;
};

export type Leg = { from: LegPlace; to: LegPlace; km: number; options: LegOption[]; chosen: string };

// ───────────── reference data ─────────────

/** Added to every flight's time in the air: getting to the airport, check-in, security, bags and the trip into town. */
export const AIRPORT_MIN = 150;

const STRONG_RAIL = new Set(["CH", "AT", "DE", "NL", "BE", "LU", "FR", "IT", "ES", "CZ", "DK", "SE", "NO", "GB", "PL", "HU", "SK", "SI", "JP", "KR"]);
const HIGH_SPEED = new Set(["FR", "ES", "IT", "DE", "BE", "NL", "GB", "JP", "KR", "CH", "AT"]);
const EUROPE_RAIL = new Set(["CH", "AT", "DE", "NL", "BE", "LU", "FR", "IT", "ES", "CZ", "DK", "SE", "NO", "PL", "HU", "SK", "SI", "HR", "PT"]);
/** Places reached by boat (normalised names). */
const ISLANDS = ["santorini", "mykonos", "naxos", "paros", "crete", "rhodes", "corfu", "hvar", "brac", "korcula", "capri", "ischia", "gili", "nusa penida", "koh samui", "koh phangan", "koh tao", "lofoten", "isle of skye", "skye"];

/** Rough door-to-door speeds (km/h) & prices (USD per km) by mode. */
const SPEED = { regionalTrain: 75, swissTrain: 60, highSpeed: 200, bus: 65, ferry: 30, flight: 750 };

function norm(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function isIsland(p: LegPlace) {
  const n = norm(p.name);
  return ISLANDS.some((i) => n.includes(i));
}

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/** New Zealand's two main islands (Cook Strait between them): South = west/south of Cook Strait. */
export function nzIsland(p: Pick<LegPlace, "iso2" | "lat" | "lng">): "north" | "south" | null {
  if (p.iso2 !== "NZ") return null;
  return p.lat < -40.4 && p.lng < 174.45 ? "south" : "north";
}

/** Driving between NZ's islands isn't possible: Cook Strait needs a ferry (about 3.5 h crossing) or a flight. */
function crossesCookStrait(from: LegPlace, to: LegPlace) {
  const a = nzIsland(from);
  const b = nzIsland(to);
  return !!a && !!b && a !== b;
}

// ───────────── scenic routes ─────────────

const MATCH_KM = 30;

function cumulativeKm(r: ScenicRoute) {
  const out = [0];
  for (let i = 1; i < r.stations.length; i++) out.push(out[i - 1] + km(r.stations[i - 1], r.stations[i]));
  return out;
}

const plain = (s: string) => norm(s).replace(/\./g, "").replace(/\s+/g, " ");

/** True when the place IS this station (by name or alias), not just near it: Nara is 28 km from Osaka but not on the Shinkansen. */
export function isStation(st: Station, p: Pick<LegPlace, "name">) {
  const n = plain(p.name);
  return [st.name, ...(st.aliases ?? [])].some((a) => {
    const s = plain(a);
    return n === s || n.startsWith(`${s} `) || n.startsWith(`${s},`);
  });
}

/** The route's station for this place: same name (or alias) and within MATCH_KM, else -1. */
function nearestStation(r: ScenicRoute, p: LegPlace) {
  let best = -1;
  let bestKm = Infinity;
  r.stations.forEach((st, i) => {
    if (!isStation(st, p)) return;
    const d = km(st, p);
    if (d < bestKm) [best, bestKm] = [i, d];
  });
  return bestKm <= MATCH_KM ? best : -1;
}

/** Scenic routes that link `from` and `to` (both near stations on the route, in either direction). */
export function scenicOptions(from: LegPlace, to: LegPlace): LegOption[] {
  const out: LegOption[] = [];
  for (const r of SCENIC_ROUTES) {
    const i = nearestStation(r, from);
    const j = nearestStation(r, to);
    if (i < 0 || j < 0 || i === j) continue;
    const cum = cumulativeKm(r);
    const share = Math.abs(cum[j] - cum[i]) / cum[cum.length - 1];
    const durationMin = Math.round(r.durationMin * share);
    const part = share > 0.95 ? "" : ` (${r.stations[i].name} → ${r.stations[j].name} section)`;
    out.push({
      id: `scenic:${r.id}`,
      kind: "scenic",
      emoji: r.emoji,
      title: `${r.name}${part}`,
      durationMin,
      costUsd: [round5(r.costUsd[0] * Math.max(share, 0.3)), round5(r.costUsd[1] * Math.max(share, 0.3))],
      changes: 0,
      live: false,
      why: r.why,
      seat: r.seat,
      reservation: r.reservation === "required" ? "Seat reservation required" : r.reservation === "recommended" ? "Reserving a seat is recommended" : undefined,
      season: r.season,
      routeId: r.id,
      links: [{ label: "Book / timetable", url: r.bookingUrl }, rome2rio(from, to)],
      // only the whole route's time is checked; a section's time is a share of it (an estimate)
      ...(r.checked && share > 0.95 ? { verified: { sources: [r.checked.source], checked: r.checked.date, priceChecked: false } } : {}),
    });
  }
  return out.sort((a, b) => a.durationMin - b.durationMin);
}

// ───────────── everyday options ─────────────

function rome2rio(from: LegPlace, to: LegPlace) {
  const slug = (p: LegPlace) => encodeURIComponent(p.name.replace(/\s+/g, "-"));
  return { label: "Compare all routes", url: `https://www.rome2rio.com/map/${slug(from)}/${slug(to)}` };
}

function railLink(from: LegPlace, to: LegPlace) {
  if (from.iso2 === "CH" || to.iso2 === "CH") return { label: "SBB timetable", url: "https://www.sbb.ch/en" };
  if (from.iso2 === "IT" && to.iso2 === "IT") return { label: "Trenitalia", url: "https://www.trenitalia.com/en.html" };
  if (from.iso2 === "JP") return { label: "Japan rail", url: "https://www.jrpass.com/timetables" };
  return { label: "Trainline", url: "https://www.thetrainline.com/" };
}

/** The everyday ways to make the trip (no scenic routes), fastest first. */
export function everydayOptions(from: LegPlace, to: LegPlace): LegOption[] {
  const d = km(from, to);
  const sameRailWorld = (STRONG_RAIL.has(from.iso2) && STRONG_RAIL.has(to.iso2) && (from.iso2 === to.iso2 || (EUROPE_RAIL.has(from.iso2) && EUROPE_RAIL.has(to.iso2))));
  const opts: LegOption[] = [];
  const base = { changes: null, live: false };

  if (crossesCookStrait(from, to)) {
    // Interislander / Bluebridge: about 3.5 h Wellington–Picton, plus the drive either side (estimate)
    const drive = Math.max(0, d - 90);
    opts.push({ ...base, id: "ferry", kind: "ferry", emoji: "⛴️", title: "Cook Strait ferry + drive", durationMin: Math.round(210 + 30 + ((drive * 1.3) / SPEED.bus) * 60),
      costUsd: [round5(60 + 0.06 * drive), round5(150 + 0.14 * drive)], links: [{ label: "Interislander", url: "https://www.interislander.co.nz/" }, rome2rio(from, to)] });
    const air = Math.round((Math.max(d, 150) / SPEED.flight) * 60);
    const dur = AIRPORT_MIN + air;
    opts.push({ ...base, id: "flight", kind: "flight", emoji: "✈️", title: "Flight", durationMin: dur, airMin: air,
      costUsd: [round5(50 + 0.06 * d), round5(130 + 0.12 * d)], links: [{ label: "Search flights", url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`flights from ${from.name} to ${to.name}`)}` }, rome2rio(from, to)] });
    return opts.sort((a, b) => a.durationMin - b.durationMin);
  }

  if ((isIsland(from) || isIsland(to)) && d < 450) {
    const dur = Math.round(30 + ((d * 1.2) / SPEED.ferry) * 60);
    opts.push({ ...base, id: "ferry", kind: "ferry", emoji: "⛴️", title: "Ferry", durationMin: dur, costUsd: [round5(20 + 0.15 * d), round5(45 + 0.35 * d)],
      links: [{ label: "Ferry times", url: "https://www.ferryhopper.com/" }, rome2rio(from, to)] });
  }

  if (sameRailWorld && d <= 900 && !(isIsland(from) || isIsland(to))) {
    const swiss = from.iso2 === "CH" && to.iso2 === "CH";
    const hsr = !swiss && HIGH_SPEED.has(from.iso2) && HIGH_SPEED.has(to.iso2) && d > 150;
    if (hsr) {
      const dur = Math.round(40 + ((d * 1.15) / SPEED.highSpeed) * 60);
      opts.push({ ...base, id: "highspeed", kind: "highspeed", emoji: "🚄", title: "High-speed train", durationMin: dur,
        costUsd: [round5(Math.max(25, 0.1 * d)), round5(Math.max(50, 0.25 * d))], links: [railLink(from, to), rome2rio(from, to)] });
    } else {
      const speed = swiss ? SPEED.swissTrain : SPEED.regionalTrain;
      const dur = Math.round(15 + ((d * 1.25) / speed) * 60);
      const perKm = swiss ? [0.45, 0.65] : [0.15, 0.3];
      opts.push({ ...base, id: "train", kind: "train", emoji: "🚆", title: "Train", durationMin: dur,
        costUsd: [round5(perKm[0] * d), round5(perKm[1] * d)], links: [railLink(from, to), rome2rio(from, to)] });
    }
  }

  if (d > 500 && !(sameRailWorld && d <= 600)) {
    const air = Math.round((d / SPEED.flight) * 60);
    const dur = AIRPORT_MIN + air; // incl. airport time
    opts.push({ ...base, id: "flight", kind: "flight", emoji: "✈️", title: "Flight", durationMin: dur, airMin: air,
      costUsd: [round5(50 + 0.06 * d), round5(130 + 0.12 * d)], links: [{ label: "Search flights", url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`flights from ${from.name} to ${to.name}`)}` }, rome2rio(from, to)] });
  }

  if (!opts.length || (d <= 600 && !opts.some((o) => o.kind === "train" || o.kind === "highspeed" || o.kind === "ferry"))) {
    const dur = Math.round(20 + ((d * 1.3) / SPEED.bus) * 60);
    opts.push({ ...base, id: "bus", kind: "bus", emoji: "🚌", title: d < 120 ? "Bus / car" : "Bus or drive", durationMin: dur,
      costUsd: [round5(Math.max(8, 0.06 * d)), round5(Math.max(20, 0.14 * d))], links: [rome2rio(from, to)] });
  }

  return opts.sort((a, b) => a.durationMin - b.durationMin);
}

/** Estimated prices per kind (same formulas as above), for legs whose time we know from a timetable. */
function estimateCost(kind: LegKind, d: number): [number, number] {
  if (kind === "highspeed") return [round5(Math.max(25, 0.1 * d)), round5(Math.max(50, 0.25 * d))];
  if (kind === "train") return [round5(0.15 * d), round5(0.3 * d)];
  if (kind === "ferry") return [round5(20 + 0.15 * d), round5(45 + 0.35 * d)];
  if (kind === "flight") return [round5(50 + 0.06 * d), round5(130 + 0.12 * d)];
  return [round5(Math.max(8, 0.06 * d)), round5(Math.max(20, 0.14 * d))];
}

const CURRENCY_SIGN: Record<string, string> = { JPY: "¥", EUR: "€", CHF: "CHF ", NZD: "NZ$", GBP: "£" };

function fmtLocal(p: LocalPrice) {
  const f = (n: number) => `${CURRENCY_SIGN[p.currency] ?? `${p.currency} `}${n.toLocaleString("en-US")}`;
  return `${p.min === p.max ? f(p.min) : `${f(p.min)}–${f(p.max)}`}${p.plus ? ` + ${p.plus}` : ""}`;
}

/** A sourced local fare in USD at the fixed fallback rates (rounded out to whole dollars). */
export function localToUsd(p: LocalPrice): [number, number] {
  const rate = FALLBACK_RATES[p.currency] ?? 1;
  return [Math.max(1, Math.floor(p.min / rate)), Math.max(1, Math.ceil(p.max / rate))];
}

/**
 * Verified overrides (lib/known-legs.ts) for this leg, or null. They win over every estimate: when a leg is listed,
 * only its checked options are offered. Ids stay unique when two options share a kind (JR and Kintetsu to Nara).
 */
export function verifiedOptions(from: LegPlace, to: LegPlace): LegOption[] | null {
  const known = knownLeg(from.name, to.name);
  if (!known) return null;
  const d = km(from, to);
  // without a sourced fare, use the planner's own estimate for that kind of transport (Swiss rail rates for Swiss legs)
  const estimates = everydayOptions(from, to);
  const estimate = (kind: LegKind) => estimates.find((e) => e.kind === kind)?.costUsd ?? (kind === "highspeed" ? estimates.find((e) => e.kind === "train")?.costUsd : undefined) ?? estimateCost(kind, d);
  const seen = new Map<string, number>();
  return known.options
    .map((o): LegOption => {
      const n = (seen.get(o.kind) ?? 0) + 1;
      seen.set(o.kind, n);
      return {
        id: n === 1 ? o.kind : `${o.kind}-${n}`, kind: o.kind, emoji: o.emoji, title: known.reversed && o.back ? o.back : o.title, durationMin: o.durationMin, airMin: o.airMin,
        changes: o.changes ?? null, live: false, fromOnly: o.fromOnly,
        costUsd: o.price ? localToUsd(o.price) : estimate(o.kind),
        priceLocal: o.price ? fmtLocal(o.price) : undefined,
        links: [o.link, rome2rio(from, to)],
        verified: { sources: known.sources, checked: known.checked, priceChecked: !!o.price && !o.price.plus },
      };
    })
    .sort((a, b) => a.durationMin - b.durationMin);
}

// ───────────── choosing ─────────────

const SCENERY_LOVERS = ["viewpoints", "photography", "hiking", "nature", "stargazing", "sunrise spots"];

/** Scenic if it costs ≤ 90 extra minutes or the traveller loves scenery; otherwise the fastest. */
export function chooseDefault(options: LegOption[], interests: string[] = [], types: string[] = []): string {
  const scenic = options.find((o) => o.kind === "scenic");
  const fastest = options.find((o) => o.kind !== "scenic") ?? options[0];
  if (!scenic) return fastest?.id ?? "";
  if (!fastest) return scenic.id;
  const lovesViews = interests.some((i) => SCENERY_LOVERS.includes(i)) || types.includes("nature") || types.includes("relax");
  return scenic.durationMin - fastest.durationMin <= 90 || lovesViews ? scenic.id : fastest.id;
}

export function legBetween(from: LegPlace, to: LegPlace, interests: string[] = [], types: string[] = []): Leg {
  const options = verifiedOptions(from, to) ?? [...scenicOptions(from, to), ...everydayOptions(from, to)];
  return { from, to, km: km(from, to), options, chosen: chooseDefault(options, interests, types) };
}

export function chosenOption(leg: Pick<Leg, "options" | "chosen">) {
  return leg.options.find((o) => o.id === leg.chosen) ?? leg.options[0];
}

/**
 * "1h 48m", or for a flight "1h 55m flight, 4h 25m door to door": the door-to-door figure adds AIRPORT_MIN, and
 * on its own next to "Direct flight" it read as time in the air.
 */
export function legTime(o: Pick<LegOption, "durationMin" | "airMin" | "fromOnly">): string {
  const from = o.fromOnly ? "from " : "";
  if (o.airMin) return `${from}${fmtDuration(o.airMin)} flight, ${fmtDuration(o.durationMin)} door to door`;
  return `${from}${fmtDuration(o.durationMin)}`;
}

/** "🚆 1 h 48 · direct · ~$35–45" · "✈️ 1h 55m flight, 4h 25m door to door · ~$90–150" */
export function optionSummary(o: LegOption, money: (usd: number) => string) {
  const parts = [
    `${o.emoji} ${legTime(o)}`,
    o.changes === 0 ? "direct" : o.changes ? `${o.changes} change${o.changes > 1 ? "s" : ""}` : null,
    o.priceLocal ?? `~${money(o.costUsd[0])}${o.costUsd[1] > o.costUsd[0] ? `–${money(o.costUsd[1])}` : ""}`,
  ];
  return parts.filter(Boolean).join(" · ");
}

/** Rail pass hints for a set of chosen legs (e.g. 3+ Swiss train legs → Swiss Travel Pass). */
export function railPassTips(legs: Pick<Leg, "from" | "to" | "options" | "chosen">[]) {
  return RAIL_PASSES.filter((p) => {
    const n = legs.filter((l) => {
      const o = chosenOption(l);
      return o && ["scenic", "train", "highspeed"].includes(o.kind) && (l.from.iso2 === p.iso2 || l.to.iso2 === p.iso2);
    }).length;
    return n >= p.minLegs;
  });
}

// ───────────── live Swiss timetable (transport.opendata.ch) ─────────────

/** Official station names: plain place names can resolve to the wrong station (e.g. "Lucerne" → "Lucens"). */
export const SBB_STATION: Record<string, string> = {
  lucerne: "Luzern", luzern: "Luzern", interlaken: "Interlaken Ost", geneva: "Genève", geneve: "Genève", zurich: "Zürich HB",
  bern: "Bern", berne: "Bern", basel: "Basel SBB", lausanne: "Lausanne", montreux: "Montreux", zermatt: "Zermatt",
  "st. moritz": "St. Moritz", "st moritz": "St. Moritz", lugano: "Lugano", locarno: "Locarno", chur: "Chur", brig: "Brig",
  grindelwald: "Grindelwald", lauterbrunnen: "Lauterbrunnen", wengen: "Wengen", murren: "Mürren", gstaad: "Gstaad",
  davos: "Davos Platz", andermatt: "Andermatt", milan: "Milano Centrale", "lake como": "Como San Giovanni", como: "Como San Giovanni",
  paris: "Paris Gare de Lyon", munich: "München Hbf", venice: "Venezia S. Lucia", florence: "Firenze S. M. N.",
  rome: "Roma Termini", vienna: "Wien Hbf", innsbruck: "Innsbruck Hbf", lyon: "Lyon Part-Dieu", strasbourg: "Strasbourg",
  stuttgart: "Stuttgart Hbf", frankfurt: "Frankfurt (Main) Hbf", salzburg: "Salzburg Hbf", tirano: "Tirano", verona: "Verona Porta Nuova",
};

export function sbbStationName(name: string) {
  return SBB_STATION[norm(name)] ?? name;
}

/** Live data only makes sense for trips touching Switzerland. */
export function liveEligible(from: LegPlace, to: LegPlace) {
  return (from.iso2 === "CH" || to.iso2 === "CH") && km(from, to) < 900;
}

export type LiveJourney = { durationMin: number; changes: number; categories: string[]; fromStation: { lat: number; lng: number }; toStation: { lat: number; lng: number } };

/** "00d01:48:00" → 108 */
export function parseSbbDuration(d: string) {
  const m = d.match(/(\d+)d(\d+):(\d+)/);
  return m ? Number(m[1]) * 1440 + Number(m[2]) * 60 + Number(m[3]) : NaN;
}

/** Merge live timetable data into the options. Ignored when the timetable picked stations far from our places. */
export function applyLive(leg: Leg, live: LiveJourney | null): Leg {
  if (!live || !Number.isFinite(live.durationMin)) return leg;
  if (km(live.fromStation, leg.from) > 25 || km(live.toStation, leg.to) > 25) return leg; // wrong station match
  const options = leg.options.map((o) => {
    if (o.kind === "scenic") {
      const route = SCENIC_ROUTES.find((r) => r.id === o.routeId);
      const runsLive = route?.sbbCategories?.some((c) => live.categories.includes(c));
      return runsLive ? { ...o, live: true } : o;
    }
    if (o.kind === "train" || o.kind === "highspeed") {
      return { ...o, durationMin: live.durationMin, changes: live.changes, live: true, title: o.kind === "highspeed" ? "High-speed train" : "Train" };
    }
    return o;
  });
  return { ...leg, options: options.sort((a, b) => (a.kind === "scenic" ? -1 : b.kind === "scenic" ? 1 : a.durationMin - b.durationMin)) };
}
