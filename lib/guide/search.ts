import { COUNTRIES, type Country, type Highlight, type Tiers } from "./destinations";

export type GuideHit =
  | { type: "country"; id: string; country: Country }
  | { type: "place"; id: string; country: Country; place: Highlight };

export const BUDGET_STYLES = ["backpacker", "comfortable", "luxury"] as const;
export type BudgetTier = (typeof BUDGET_STYLES)[number];

/** Maps the profile's budget_style to a guide tier. */
export const PROFILE_TO_TIER: Record<string, BudgetTier> = { shoestring: "backpacker", mid: "comfortable", luxury: "luxury" };

export function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function slug(s: string) {
  return normalize(s).replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** 🇨🇭 from "CH" */
export function flag(iso2: string) {
  return String.fromCodePoint(...[...iso2.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

const ALL: GuideHit[] = COUNTRIES.flatMap((country) => [
  { type: "country" as const, id: country.id, country },
  // single-place countries (e.g. Singapore) don't need a separate city entry
  ...(country.highlights.length === 1 && normalize(country.highlights[0].name) === normalize(country.name)
    ? []
    : country.highlights.map((place) => ({ type: "place" as const, id: `${country.id}/${slug(place.name)}`, country, place }))),
]);

function names(h: GuideHit) {
  return h.type === "country" ? [h.country.name, ...(h.country.aliases ?? [])] : [h.place.name, ...(h.place.aliases ?? [])];
}

function score(h: GuideHit, q: string) {
  let best = 0;
  for (const raw of names(h)) {
    const n = normalize(raw);
    if (n === q) best = Math.max(best, 100);
    else if (n.startsWith(q)) best = Math.max(best, 60);
    else if (n.split(/[\s-]+/).some((w) => w.startsWith(q))) best = Math.max(best, 40);
    else if (q.length >= 3 && n.includes(q)) best = Math.max(best, 20);
  }
  // countries win ties so "italy" shows Italy before Italian places
  return best ? best + (h.type === "country" ? 1 : 0) : 0;
}

export function searchGuide(query: string, limit = 8): GuideHit[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  return ALL.map((h) => ({ h, s: score(h, q) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.h);
}

export function getGuide(id: string): GuideHit | null {
  return ALL.find((h) => h.id === id) ?? null;
}

export function countryByMapCode(code: string): Country | null {
  return COUNTRIES.find((c) => c.code === code) ?? null;
}

// ───────────── derived facts for a hit ─────────────

export function hitName(h: GuideHit) {
  return h.type === "country" ? h.country.name : h.place.name;
}

export function hitCoords(h: GuideHit) {
  return h.type === "country"
    ? { lat: h.country.highlights[0]?.lat ?? h.country.lat, lng: h.country.highlights[0]?.lng ?? h.country.lng }
    : { lat: h.place.lat, lng: h.place.lng };
}

export function hitDailyUsd(h: GuideHit): Tiers {
  return h.type === "place" ? h.place.dailyUsd ?? h.country.dailyUsd : h.country.dailyUsd;
}

export function hitBusy(h: GuideHit): number[] {
  return h.type === "place" ? h.place.busy ?? h.country.busy : h.country.busy;
}

export function hitDays(h: GuideHit) {
  if (h.type === "country") return h.country.days;
  const d = h.place.days;
  return { min: Math.max(1, d - 1), ideal: d, max: d + 2 };
}

export function tierIndex(t: BudgetTier) {
  return BUDGET_STYLES.indexOf(t);
}
