import { z } from "zod";
import { medianCentre, nearMap } from "./nearby";
import { dedupePlaces } from "./dedupe";
import type { VettedPlace } from "../places";
import type { Itinerary, ItineraryActivity, ParsedBooking, Profile, TripRequest } from "../schemas";

/** What every AI provider (Gemini, Claude, or the no-AI rules engine) must implement. */
export interface ItineraryProvider {
  name: "gemini" | "claude" | "rules";
  generateItinerary(profile: Profile, trip: TripRequest, bookingsNote?: string): Promise<GeneratedItinerary>;
  suggestSwap(profile: Profile, destination: string, current: SwapTarget, excludePlaceIds: string[]): Promise<SwapResult>;
  /** Rules engine can't read emails, so this is optional. */
  extractBookings?(input: BookingInput): Promise<ParsedBooking[]>;
}

export type GeneratedItinerary = { itinerary: Itinerary; places: Map<string, VettedPlace> };
export type SwapTarget = {
  title: string;
  category: string | null;
  time_slot: string;
  address: string | null;
  est_cost?: number | null;
  duration_min?: number | null;
};
export type SwapResult = { activity: ItineraryActivity; place: VettedPlace | null };

export type BookingInput =
  | { kind: "text"; text: string }
  | { kind: "pdf"; base64: string }
  | { kind: "image"; base64: string; mediaType: "image/png" | "image/jpeg" | "image/webp" | "image/gif" };

/** Thrown when an AI provider is out of quota / unavailable, so callers can fall back to rules. */
export class ProviderUnavailableError extends Error {}

// ────────────────────────── prompts ──────────────────────────

export function describeTraveler(p: Profile) {
  return [
    `Traveler types: ${p.traveler_types.join(", ") || "not specified"}`,
    `Interests: ${p.interests.join(", ") || "not specified"}`,
    `Preferred pace: ${p.pace} (slow ≈ 2 activities/day, balanced ≈ 3-4, packed ≈ 5+)`,
    `Budget style: ${p.budget_style}`,
  ].join("\n");
}

export function describeTrip(t: TripRequest, bookingsNote?: string) {
  return [
    `Destination: ${t.destination}`,
    `Length: ${t.days} day(s)`,
    t.budget_known === false
      ? `Budget: not set. Don't guess prices: use est_cost 0 for every activity (the app shows these as "price not available").`
      : `Total budget for activities & food: ${t.budget} ${t.currency} per person`,
    t.start_date ? `Start date: ${t.start_date}` : null,
    bookingsNote ? `Known bookings:\n${bookingsNote}` : null,
    t.exclude_place_ids?.length ? "Some places are already in the trip; do not repeat them (they are excluded from the candidates)." : null,
    t.arrival_travel_min
      ? `Day 1 starts with travel: ${t.arrival_note ?? "a journey"} (~${Math.round(t.arrival_travel_min / 60 * 10) / 10} h). Keep day 1 light${t.arrival_travel_min > 300 ? " (evening only)" : t.arrival_travel_min > 120 ? " (skip the morning)" : ""}.`
      : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export const PLAN_SYSTEM = `You are an expert itinerary designer. Build a day-by-day plan from the vetted candidate places.

Rules:
- Only use place_id values that appear in the candidate list. For unstructured activities
  ("stroll the old town", "beach time") use an empty place_id.
- Group each day around one or two nearby neighbourhoods to keep travel short.
- Respect the pace and keep the total est_cost across all days within the budget.
- Respect opening hours where given.
- Every activity gets one fitting emoji and a short, specific why_for_you that refers to the
  traveler's interests (not generic praise).
- If there are flight bookings, keep the arrival and departure days light.
- Give each day a playful theme title.
- day_index is 0-based.`;

export const BOOKING_INSTRUCTION =
  "Extract every flight leg and hotel stay from this booking confirmation. " +
  "Use ISO 8601 datetimes with the local offset if shown. Use empty strings for unknown fields. " +
  "Ignore marketing content.";

/** The fetched places a plan may use: within reach of the stop's centre (far ones become day-trip ideas). */
export async function reachable(places: Map<string, VettedPlace>, trip: Pick<TripRequest, "centre">) {
  const near = nearMap(places, trip.centre ?? medianCentre([...places.values()]));
  // The same place listed twice (another name or language): offer only the listing with more reviews.
  const { dupCategory } = await import("./rules");
  const { kept, removed } = dedupePlaces([...near.values()], dupCategory);
  if (removed.length) console.log(`[dedupe] ${removed.map((r) => `${r.dropped.name} ≈ ${r.kept.name}`).join("; ")}`);
  return new Map(kept.map((p) => [p.place_id, p]));
}

export function candidatesForPrompt(places: Map<string, VettedPlace>, exclude: string[] = []) {
  const banned = new Set(exclude);
  return [...places.values()].filter((p) => !banned.has(p.place_id)).map((p) => ({
    place_id: p.place_id,
    name: p.name,
    address: p.address,
    rating: p.rating,
    review_count: p.review_count,
    price_level: p.price_level,
    type: p.type,
    opening_hours: p.opening_hours,
  }));
}

export function placeForTool(p: VettedPlace) {
  return {
    place_id: p.place_id,
    name: p.name,
    address: p.address,
    rating: p.rating,
    review_count: p.review_count,
    price_level: p.price_level,
    type: p.type,
    latest_review_at: p.latest_review_at,
    recent_reviews: p.recent_review_snippets,
  };
}

/** Drop any activity whose place_id wasn't in the vetted set (guards against invented places). */
export function sanitizeItinerary(it: Itinerary, places: Map<string, unknown>, days: number, exclude: string[] = []): Itinerary {
  const banned = new Set(exclude);
  return {
    ...it,
    days: it.days
      .filter((d) => d.day_index >= 0 && d.day_index < days)
      .map((d) => ({
        ...d,
        activities: d.activities.filter((a) => a.place_id === "" || (places.has(a.place_id) && !banned.has(a.place_id))),
      })),
  };
}

// ────────────────────────── one-pass candidate gathering ──────────────────────────

export const QUERY_SYSTEM = `You are a local-expert travel researcher. Suggest specific Google Maps searches that would find
places THIS traveler would love at the destination: hidden gems, neighbourhood favourites, specific kinds of food,
viewpoints and activities matching their interests. Avoid generic "top attractions" searches.
Each search must include the destination name, e.g. "natural wine bar Alfama Lisbon".`;

export const QuerySuggestionsSchema = z.object({
  queries: z.array(z.string()).describe("6-8 specific searches, each including the destination"),
});

/**
 * Run the AI's suggested searches together with the rules engine's interest-based searches, all in parallel,
 * and return every vetted (open, well-rated, recently reviewed) place found.
 */
export async function gatherCandidates(
  profile: Profile,
  trip: TripRequest,
  aiQueries: string[],
): Promise<Map<string, VettedPlace>> {
  const { planSearches } = await import("./rules");
  const { searchVettedPlaces } = await import("../places");
  const queries = [
    ...new Set([
      ...aiQueries.slice(0, 8).map((q) => q.trim()).filter((q) => q.length > 3),
      ...planSearches(profile, trip.destination).map((s) => s.query),
    ]),
  ].slice(0, 14);
  const results = await Promise.all(
    queries.map((q) => searchVettedPlaces(q).then((r) => r.vetted, () => [] as VettedPlace[])),
  );
  const places = new Map<string, VettedPlace>();
  for (const p of results.flat()) if (!places.has(p.place_id)) places.set(p.place_id, p);
  return places;
}
