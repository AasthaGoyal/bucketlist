/**
 * The same place listed twice (e.g. "Open kitchen" and "Odprta Kuhna"). Uses only fields already fetched:
 * exact repeats by Google place id, and likely duplicates that are
 *   very close (≤ DUP_KM) AND the same category AND a very similar name, or (food and drink only) the same street address.
 * Distance alone is never enough: two different restaurants can be next door to each other.
 * The listing with more reviews is kept.
 */
import { km } from "../route";

export const DUP_KM = 0.15;

export type DupCandidate = {
  place_id?: string | null;
  name?: string | null;
  title?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  category?: string | null;
  review_count?: number | null;
};

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// Words that say what kind of place it is rather than which one.
const GENERIC = new Set(["the", "a", "restaurant", "restavracija", "ristorante", "cafe", "caffe", "kavarna", "bar", "pub", "bistro", "gostilna", "trattoria", "pizzeria", "hotel", "and", "&", "de", "la", "le", "il", "na", "in"]);

export function nameTokens(name: string) {
  return fold(name).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !GENERIC.has(w));
}

/** "Very similar" names: same words, one name inside the other, or a near-identical spelling. */
export function similarNames(a: string, b: string) {
  const ta = nameTokens(a), tb = nameTokens(b);
  if (!ta.length || !tb.length) return false;
  const ja = ta.join(" "), jb = tb.join(" ");
  if (ja === jb) return true;
  if ((ja.length >= 5 && jb.includes(ja)) || (jb.length >= 5 && ja.includes(jb))) return true;
  const shared = ta.filter((w) => tb.includes(w)).length;
  if (shared / new Set([...ta, ...tb]).size >= 0.6) return true;
  return ja.length >= 6 && jb.length >= 6 && editRatio(ja, jb) >= 0.85;
}

function editRatio(a: string, b: string) {
  const d: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return 1 - d[b.length] / Math.max(a.length, b.length);
}

/** Street name and house number from the part of the address before the first comma. */
export function streetParts(address: string | null | undefined) {
  const first = fold(address ?? "").split(",")[0].replace(/\s+/g, " ").trim();
  const number = first.match(/\d+[a-z]?/)?.[0] ?? null;
  const street = first.replace(/\d+[a-z]?/g, " ").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  return { street, number };
}

/**
 * Same street address. Google sometimes lists one entry without the house number (the 20 Dec test had
 * "Pogačarjev trg" and "Pogačarjev trg 1"), so a missing number matches; two different numbers don't,
 * and at least one side must have a number.
 */
export function sameAddress(a: string | null | undefined, b: string | null | undefined) {
  const x = streetParts(a), y = streetParts(b);
  if (x.street.length < 4 || x.street !== y.street) return false;
  if (!x.number && !y.number) return false;
  return !x.number || !y.number || x.number === y.number;
}

const label = (p: DupCandidate) => p.name ?? p.title ?? "";
const isFoodOrDrink = (category: string) => /food|breakfast|night|café|cafe|bar|restaurant/i.test(category);

export function likelyDuplicate(a: DupCandidate, b: DupCandidate, categoryOf: (p: DupCandidate) => string) {
  if (a.place_id && a.place_id === b.place_id) return true;
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return false;
  if (km({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) > DUP_KM) return false;
  if (categoryOf(a) !== categoryOf(b)) return false;
  if (similarNames(label(a), label(b))) return true;
  // One building often holds several sights (two museums at one address), so for sights a shared address isn't
  // enough on its own. A restaurant, café or bar rarely has two listings at one address unless they're the same place.
  return isFoodOrDrink(categoryOf(a)) && sameAddress(a.address, b.address);
}

/** Collapses duplicates in a list of fetched places, keeping the one with more reviews. */
export function dedupePlaces<T extends DupCandidate>(places: T[], categoryOf: (p: DupCandidate) => string) {
  const sorted = [...places].sort((a, b) => (b.review_count ?? 0) - (a.review_count ?? 0));
  const kept: T[] = [];
  const removed: { dropped: T; kept: T }[] = [];
  for (const p of sorted) {
    const twin = kept.find((k) => likelyDuplicate(k, p, categoryOf));
    if (twin) removed.push({ dropped: p, kept: twin });
    else kept.push(p);
  }
  return { kept, removed };
}

/**
 * Final pass over the new cards of a build: a card that repeats, or is a likely duplicate of, a card staying in the
 * trip (other stops, other days, locked ones) or an earlier new card is swapped for an unused fetched place of the
 * same kind, or dropped when there is none. Cards staying in the trip are never touched.
 */
export function replaceDuplicateRows<T extends DupCandidate & { day_index: number }, P extends DupCandidate>(opts: {
  rows: T[];
  staying: DupCandidate[];
  pool: P[];
  categoryOf: (p: DupCandidate) => string;
  kindOf: (p: DupCandidate) => string;
  toItem: (p: P, replacing: T) => T;
}) {
  const out: T[] = [];
  const removed: { dropped: string; kept: string; added: string | null }[] = [];
  const taken = new Set([...opts.staying, ...opts.rows].map((x) => x.place_id).filter(Boolean));
  for (const row of opts.rows) {
    const others = [...opts.staying, ...out];
    const twin = others.find((o) => likelyDuplicate(o, row, opts.categoryOf));
    if (!twin) {
      out.push(row);
      continue;
    }
    const sameDay = out.filter((o) => o.day_index === row.day_index && o.lat != null && o.lng != null);
    const near = (p: P) => (sameDay.length && p.lat != null && p.lng != null ? Math.min(...sameDay.map((o) => km(o as { lat: number; lng: number }, p as { lat: number; lng: number }))) : 0);
    const swap = opts.pool
      .filter((p) => !taken.has(p.place_id) && opts.kindOf(p) === opts.kindOf(row) && !others.some((o) => likelyDuplicate(o, p, opts.categoryOf)))
      .sort((a, b) => near(a) - near(b) || (b.review_count ?? 0) - (a.review_count ?? 0))[0];
    if (swap) {
      taken.add(swap.place_id);
      out.push(opts.toItem(swap, row));
    }
    removed.push({ dropped: label(row), kept: label(twin), added: swap ? label(swap) : null });
  }
  return { rows: out, removed };
}
