/**
 * Google Places API (New) wrapper + "freshness" filters.
 *
 * This is the anti-stale-top-10 layer: every candidate the AI may put in an
 * itinerary must come through here, so it has a *current* rating, enough
 * reviews, is open for business, and has been reviewed recently.
 */

import { cacheKey, cached, db } from "./places-cache";
import { PlacesCapReachedError, spendPlacesCall } from "./usage";

const TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";

const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.businessStatus",
  "places.priceLevel",
  "places.primaryType",
  "places.regularOpeningHours.weekdayDescriptions",
  "places.reviews",
].join(",");

export type RawPlace = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  rating?: number;
  userRatingCount?: number;
  businessStatus?: "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY" | string;
  priceLevel?: string;
  primaryType?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  reviews?: { publishTime?: string; rating?: number; text?: { text: string } }[];
};

export type VettedPlace = {
  place_id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  rating: number;
  review_count: number;
  price_level: string | null;
  type: string | null;
  opening_hours: string[];
  latest_review_at: string | null;
  recent_review_snippets: string[];
};

export const FRESHNESS_RULES = {
  minRating: 4.0,
  minReviews: 50,
  /** Newest review must be within this many days; otherwise the place is likely past its prime or dead. */
  maxDaysSinceLatestReview: 365,
};

export type RejectReason = "closed" | "low_rating" | "few_reviews" | "stale_reviews";

/** Pure function so it can be unit-tested. Returns null if the place passes. */
export function rejectReason(
  p: RawPlace,
  now: Date = new Date(),
  rules = FRESHNESS_RULES,
): RejectReason | null {
  if (p.businessStatus && p.businessStatus !== "OPERATIONAL") return "closed";
  if ((p.rating ?? 0) < rules.minRating) return "low_rating";
  if ((p.userRatingCount ?? 0) < rules.minReviews) return "few_reviews";

  const latest = latestReviewDate(p);
  if (latest) {
    const ageDays = (now.getTime() - latest.getTime()) / 86_400_000;
    if (ageDays > rules.maxDaysSinceLatestReview) return "stale_reviews";
  }
  return null;
}

function latestReviewDate(p: RawPlace): Date | null {
  const times = (p.reviews ?? [])
    .map((r) => (r.publishTime ? new Date(r.publishTime) : null))
    .filter((d): d is Date => !!d && !isNaN(d.getTime()));
  if (!times.length) return null;
  return new Date(Math.max(...times.map((d) => d.getTime())));
}

export function toVetted(p: RawPlace): VettedPlace {
  const latest = latestReviewDate(p);
  const recent = [...(p.reviews ?? [])]
    .sort((a, b) => (b.publishTime ?? "").localeCompare(a.publishTime ?? ""))
    .slice(0, 2)
    .map((r) => (r.text?.text ?? "").slice(0, 200))
    .filter(Boolean);

  return {
    place_id: p.id,
    name: p.displayName?.text ?? "Unknown",
    address: p.formattedAddress ?? "",
    lat: p.location?.latitude ?? null,
    lng: p.location?.longitude ?? null,
    rating: p.rating ?? 0,
    review_count: p.userRatingCount ?? 0,
    price_level: p.priceLevel ?? null,
    type: p.primaryType ?? null,
    opening_hours: p.regularOpeningHours?.weekdayDescriptions ?? [],
    latest_review_at: latest?.toISOString() ?? null,
    recent_review_snippets: recent,
  };
}

/**
 * Cached wrapper: repeat searches within 30 days come from the cache (see lib/places-cache.ts).
 * Once today's cost cap is reached (lib/usage.ts), only cached results are served: an older copy if we have one,
 * otherwise no results for that search.
 */
export async function textSearch(query: string, maxResults = 10): Promise<RawPlace[]> {
  try {
    return await cached(cacheKey(query, maxResults), () => liveTextSearch(query, maxResults), undefined, {
      staleOn: (e) => e instanceof PlacesCapReachedError,
    });
  } catch (e) {
    if (e instanceof PlacesCapReachedError) return [];
    throw e;
  }
}

async function liveTextSearch(query: string, maxResults: number): Promise<RawPlace[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new Error("GOOGLE_PLACES_API_KEY is not set");
  await spendPlacesCall(await db()); // counts toward today's cap; throws when it's used up
  console.log(`[places] live Google search: ${query}`); // cached searches don't log, so this counts the paid ones

  const res = await fetch(TEXT_SEARCH_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": FIELD_MASK,
    },
    body: JSON.stringify({ textQuery: query, pageSize: maxResults }),
  });
  if (!res.ok) {
    throw new Error(`Places search failed (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as { places?: RawPlace[] };
  return json.places ?? [];
}

/** Search + filter. Returns only places that pass the freshness rules. */
export async function searchVettedPlaces(query: string) {
  const raw = await textSearch(query);
  const vetted: VettedPlace[] = [];
  let rejected = 0;
  for (const p of raw) {
    if (rejectReason(p)) rejected++;
    else vetted.push(toVetted(p));
  }
  return { vetted, rejected };
}
