/**
 * Affiliate partners: one place for all of them.
 *
 * Each partner is switched on by ONE environment variable holding its deep-link template, e.g.
 *   AFFILIATE_BOOKING_URL = https://www.booking.com/searchresults.html?ss={city}&checkin={checkIn}&checkout={checkOut}&aid=1234567
 * Placeholders (all URL-encoded for you): {city} {country} {query} {checkIn} {checkOut} {from} {to}
 *   plus looked-up ones: {tiqetsUrl} (the city's Tiqets page) and {airaloSlug} (the country's Airalo eSIM page).
 * Inside an already-encoded `u=` parameter (Travelpayouts links) add ":twice", e.g. {query:twice}, so the value
 * survives the extra decoding.
 * Paste whatever link format the program (or Travelpayouts) gives you and swap the search words for placeholders.
 * No variable → that partner's links never render (no broken links, no placeholders on the live site).
 *
 * Templates stay on the server: the page only ever links to /api/out?p=…, which builds the real URL,
 * logs the click (no personal data) and redirects.
 */

import TIQETS from "./affiliate-data/tiqets-cities.json";
import AIRALO from "./affiliate-data/airalo-countries.json";
import { COUNTRIES } from "./guide/destinations";

export type PartnerKind = "hotel" | "tours" | "transport" | "esim" | "insurance" | "cars";
export type Area = "asia" | "europe" | "japan" | "other";

export type Partner = {
  id: string;
  label: string;
  kind: PartnerKind;
  env: string;
  /** Where this partner is the better pick (ties go to list order). Empty = everywhere. */
  strongIn: Area[];
  /** Only offered here (e.g. a Japan Rail Pass seller). Empty = everywhere. */
  onlyIn?: Area[];
  /** Partners with a page per city/country: only offered where that page is known to exist. */
  available?: (ctx: LinkContext) => boolean;
};

const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The city's Tiqets page, from Tiqets' own city list (lib/affiliate-data/tiqets-cities.json), else null. */
export function tiqetsUrl(city: string | null | undefined): string | null {
  if (!city) return null;
  const cities = TIQETS.cities as Record<string, string>;
  const s = slugify(city.replace(/\(.*\)/, ""));
  return cities[s] ?? cities[s.replace(/-city$/, "")] ?? null;
}

/** The country's Airalo eSIM page slug (checked to exist: lib/affiliate-data/airalo-countries.json), else null. */
export function airaloSlug(country: string | null | undefined): string | null {
  if (!country) return null;
  const want = slugify(country);
  const c = COUNTRIES.find((x) => x.id === want || slugify(x.name) === want || (x.aliases ?? []).some((a) => slugify(a) === want));
  return c ? ((AIRALO.slugs as Record<string, string>)[c.id] ?? null) : null;
}

export const PARTNERS: Partner[] = [
  // hotels
  { id: "agoda", label: "Agoda", kind: "hotel", env: "AFFILIATE_AGODA_URL", strongIn: ["asia", "japan"] },
  { id: "booking", label: "Booking.com", kind: "hotel", env: "AFFILIATE_BOOKING_URL", strongIn: [] },
  { id: "tripcom", label: "Trip.com", kind: "hotel", env: "AFFILIATE_TRIPCOM_URL", strongIn: ["asia", "japan"] },
  { id: "hostelworld", label: "Hostelworld", kind: "hotel", env: "AFFILIATE_HOSTELWORLD_URL", strongIn: [] },
  // tours & activities
  { id: "klook", label: "Klook", kind: "tours", env: "AFFILIATE_KLOOK_URL", strongIn: ["asia", "japan"] },
  { id: "getyourguide", label: "GetYourGuide", kind: "tours", env: "AFFILIATE_GETYOURGUIDE_URL", strongIn: ["europe"] },
  {
    id: "tiqets", label: "Tiqets", kind: "tours", env: "AFFILIATE_TIQETS_URL", strongIn: ["europe", "other"],
    available: (ctx) => !!tiqetsUrl(ctx.city),
  },
  { id: "viator", label: "Viator", kind: "tours", env: "AFFILIATE_VIATOR_URL", strongIn: [] },
  // trains & transport
  { id: "jrpass", label: "Japan Rail Pass", kind: "transport", env: "AFFILIATE_JRPASS_URL", strongIn: ["japan"], onlyIn: ["japan"] },
  { id: "12go", label: "12Go", kind: "transport", env: "AFFILIATE_12GO_URL", strongIn: ["asia", "japan"], onlyIn: ["asia", "japan"] },
  { id: "trainline", label: "Trainline", kind: "transport", env: "AFFILIATE_TRAINLINE_URL", strongIn: ["europe"], onlyIn: ["europe"] },
  { id: "omio", label: "Omio", kind: "transport", env: "AFFILIATE_OMIO_URL", strongIn: ["europe"], onlyIn: ["europe"] },
  // before you go
  { id: "airalo", label: "Airalo", kind: "esim", env: "AFFILIATE_AIRALO_URL", strongIn: [], available: (ctx) => !!airaloSlug(ctx.country) },
  { id: "safetywing", label: "SafetyWing", kind: "insurance", env: "AFFILIATE_SAFETYWING_URL", strongIn: [] },
  { id: "worldnomads", label: "World Nomads", kind: "insurance", env: "AFFILIATE_WORLDNOMADS_URL", strongIn: [] },
  // car hire (slot only: no placement on the site yet)
  { id: "discovercars", label: "DiscoverCars", kind: "cars", env: "AFFILIATE_DISCOVERCARS_URL", strongIn: [] },
];

export const AFFILIATE_DISCLOSURE = "Some links earn us a small commission at no extra cost to you.";

/** Every affiliate <a> gets these. */
export const AFFILIATE_LINK_PROPS = { rel: "sponsored noopener", target: "_blank" } as const;

const ASIA = new Set(["KR", "SG", "TH", "VN", "ID", "MY", "PH", "KH", "LA", "MM", "TW", "HK", "MO", "CN", "IN", "LK", "NP", "MV", "BT", "BD"]);
const EUROPE = new Set([
  "CH", "FR", "IT", "ES", "PT", "DE", "AT", "NL", "BE", "GB", "IE", "GR", "HR", "CZ", "HU", "PL", "NO", "SE", "DK", "IS", "FI", "TR",
  "LU", "SI", "SK", "RO", "BG", "EE", "LV", "LT", "ME", "AL", "RS", "BA", "MK", "MT", "CY", "MC", "LI",
]);

export function areaOf(iso2: string | null | undefined): Area {
  const c = (iso2 ?? "").toUpperCase();
  if (c === "JP") return "japan";
  if (ASIA.has(c)) return "asia";
  if (EUROPE.has(c)) return "europe";
  return "other";
}

export type LinkContext = {
  city?: string | null;
  country?: string | null;
  query?: string | null;
  checkIn?: string | null; // YYYY-MM-DD
  checkOut?: string | null;
  from?: string | null;
  to?: string | null;
};

type Env = Record<string, string | undefined>;

/** Ids of partners whose template is set. Server only (reads env). */
export function enabledPartnerIds(env: Env = process.env): string[] {
  return PARTNERS.filter((p) => isTemplate(env[p.env])).map((p) => p.id);
}

function isTemplate(v: string | undefined): v is string {
  return !!v && /^https:\/\/[^\s]+$/.test(v.trim());
}

export function partnerById(id: string): Partner | null {
  return PARTNERS.find((p) => p.id === id) ?? null;
}

/**
 * The best enabled partner of a kind for an area: one that's strong there first, then the rest in list order.
 * Partners limited to other areas (a JR Pass outside Japan) are skipped.
 */
export function pickPartner(kind: PartnerKind, area: Area, enabled: string[], ctx: LinkContext = {}): Partner | null {
  const usable = PARTNERS.filter(
    (p) => p.kind === kind && enabled.includes(p.id) && (!p.onlyIn || p.onlyIn.includes(area)) && (!p.available || p.available(ctx)),
  );
  return usable.find((p) => p.strongIn.includes(area)) ?? usable.find((p) => p.strongIn.length === 0) ?? usable[0] ?? null;
}

/** Fills a template's placeholders (URL-encoded); unknown/missing placeholders become empty. Server only. */
export function fillTemplate(template: string, ctx: LinkContext): string {
  const values: Record<string, string> = {
    city: ctx.city ?? "",
    country: ctx.country ?? "",
    query: ctx.query ?? ctx.city ?? ctx.country ?? "",
    checkIn: ctx.checkIn ?? "",
    checkOut: ctx.checkOut ?? "",
    from: ctx.from ?? "",
    to: ctx.to ?? "",
    tiqetsUrl: tiqetsUrl(ctx.city) ?? "",
    airaloSlug: airaloSlug(ctx.country) ?? "",
  };
  // {name} = encoded once; {name:twice} = encoded twice (for values inside an already-encoded u= link)
  return template.trim().replace(/\{(\w+)(:twice)?\}/g, (_, k: string, twice?: string) => {
    const once = encodeURIComponent(values[k] ?? "");
    return twice ? encodeURIComponent(once) : once;
  });
}

/** The real partner URL, or null when the partner is off. Server only. */
export function affiliateUrl(partnerId: string, ctx: LinkContext, env: Env = process.env): string | null {
  const p = partnerById(partnerId);
  const template = p ? env[p.env] : undefined;
  if (!p || !isTemplate(template)) return null;
  if (p.available && !p.available(ctx)) return null; // no page for this city/country: never send people to a dead end
  return fillTemplate(template, ctx);
}

/** Keys allowed through /api/out (short names keep links tidy). */
const OUT_KEYS: Record<keyof LinkContext, string> = {
  city: "city", country: "dest", query: "q", checkIn: "in", checkOut: "out", from: "from", to: "to",
};

/** Same-site link that logs the click then redirects to the partner. Safe for client code (no IDs inside). */
export function outHref(partnerId: string, ctx: LinkContext, page: string): string {
  const qs = new URLSearchParams({ p: partnerId });
  for (const [k, short] of Object.entries(OUT_KEYS) as [keyof LinkContext, string][]) {
    const v = ctx[k];
    if (v) qs.set(short, String(v).slice(0, 120));
  }
  qs.set("page", page.slice(0, 200));
  return `/api/out?${qs.toString()}`;
}

/**
 * Partners whose ready-made product links (which already carry our tracking, e.g. Viator API productUrl)
 * may pass through /api/out. Only these hosts: anything else is refused, so /api/out can't be an open redirect.
 */
const PRODUCT_HOSTS: Record<string, string[]> = { viator: ["viator.com"] };

export function allowedProductUrl(partnerId: string, raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const hosts = PRODUCT_HOSTS[partnerId] ?? [];
    const ok = u.protocol === "https:" && hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
    return ok ? u.toString() : null;
  } catch {
    return null;
  }
}

/** /api/out link for a ready-made product URL (logged, then redirected). */
export function outHrefForUrl(partnerId: string, url: string, page: string, ctx: LinkContext = {}): string {
  const base = outHref(partnerId, ctx, page);
  return `${base}&u=${encodeURIComponent(url)}`;
}

/** Reads /api/out's query back into a context. */
export function contextFromQuery(q: URLSearchParams): LinkContext {
  const ctx: LinkContext = {};
  for (const [k, short] of Object.entries(OUT_KEYS) as [keyof LinkContext, string][]) {
    const v = q.get(short);
    if (v) ctx[k] = v.slice(0, 120);
  }
  return ctx;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Check-in/out dates for each stop of a trip, from the start date and each stop's days. */
export function stopDates(startDate: string | null | undefined, offsetDays: number, days: number) {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { checkIn: null, checkOut: null };
  const start = new Date(`${startDate}T00:00:00Z`);
  const inD = new Date(start.getTime() + offsetDays * 86_400_000);
  const outD = new Date(inD.getTime() + Math.max(1, days) * 86_400_000);
  return { checkIn: iso(inD), checkOut: iso(outD) };
}

/** Transport kinds that are booked as tickets (not flights: no flight partner yet). */
export function isBookableLeg(kind: string): boolean {
  return ["scenic", "highspeed", "train", "ferry", "bus"].includes(kind);
}
