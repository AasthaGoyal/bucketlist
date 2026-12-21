import type { LegOption } from "./transport";
import { z } from "zod";

// ───────── profile ─────────
export const TRAVELER_TYPES = ["relax", "adventure", "culture", "foodie", "nightlife", "nature"] as const;
export const PACES = ["slow", "balanced", "packed"] as const;
export const BUDGET_STYLES = ["shoestring", "mid", "luxury"] as const;

export const ProfileSchema = z.object({
  name: z.string().nullable().optional(),
  traveler_types: z.array(z.enum(TRAVELER_TYPES)),
  interests: z.array(z.string()),
  pace: z.enum(PACES),
  budget_style: z.enum(BUDGET_STYLES),
});
export type Profile = z.infer<typeof ProfileSchema>;

// ───────── trip request ─────────
export const TripRequestSchema = z.object({
  destination: z.string().min(2).max(120),
  days: z.number().int().min(1).max(30),
  budget: z.number().positive(),
  /** false when the traveller entered no budget: `budget` is then a placeholder and prices aren't estimated from it. */
  budget_known: z.boolean().optional(),
  currency: z.string().length(3).default("USD"),
  start_date: z.string().nullable().optional(),
  /** Places already in the trip (e.g. when regenerating one day) that must not be suggested again. */
  exclude_place_ids: z.array(z.string()).optional(),
  /** The stop's centre. Days stay within a set distance of it; farther places become day-trip ideas. */
  centre: z.object({ lat: z.number(), lng: z.number() }).nullable().optional(),
  /** Minutes spent travelling into this place on day 1 (makes the arrival day lighter). */
  arrival_travel_min: z.number().optional(),
  /** e.g. "Luzern–Interlaken Express from Lucerne (1 h 50)". */
  arrival_note: z.string().optional(),
});
export type TripRequest = z.infer<typeof TripRequestSchema>;

// ───────── itinerary (Claude structured output) ─────────
export const TIME_SLOTS = ["morning", "afternoon", "evening"] as const;

export const ItineraryActivitySchema = z.object({
  place_id: z.string().describe("Google place id from the vetted candidates list, or empty string for a free-form activity like 'wander the old town'"),
  title: z.string(),
  emoji: z.string().describe("One emoji that captures the activity"),
  category: z.string(),
  time_slot: z.enum(TIME_SLOTS),
  est_cost: z.number().describe("Estimated cost per person in the trip currency"),
  duration_min: z.number().int(),
  why_for_you: z.string().describe("One short, specific sentence on why this suits THIS traveler"),
});

export const ItineraryDaySchema = z.object({
  day_index: z.number().int().describe("0-based day number"),
  theme: z.string().describe("Short fun day title, e.g. 'Tiles, tarts & sunset views'"),
  neighborhood: z.string(),
  activities: z.array(ItineraryActivitySchema),
});

export const ItinerarySchema = z.object({
  cover_emoji: z.string(),
  summary: z.string(),
  days: z.array(ItineraryDaySchema),
});
export type Itinerary = z.infer<typeof ItinerarySchema>;
export type ItineraryActivity = z.infer<typeof ItineraryActivitySchema>;

// ───────── bookings (Claude structured output) ─────────
export const ParsedBookingSchema = z.object({
  type: z.enum(["flight", "hotel"]),
  provider: z.string().describe("Airline or hotel name"),
  confirmation_no: z.string(),
  start_at: z.string().describe("ISO 8601 datetime: departure (flight) or check-in (hotel). Empty string if unknown."),
  end_at: z.string().describe("ISO 8601 datetime: arrival (flight) or check-out (hotel). Empty string if unknown."),
  origin: z.string().describe("Flight origin airport/city, empty for hotels"),
  destination: z.string().describe("Flight destination airport/city, empty for hotels"),
  address: z.string().describe("Hotel address, empty for flights"),
  flight_number: z.string().describe("Empty for hotels"),
});
export type ParsedBooking = z.infer<typeof ParsedBookingSchema>;

export const BookingsExtractionSchema = z.object({
  bookings: z.array(ParsedBookingSchema).describe("Every flight leg and hotel stay found. Empty if none."),
});

// ───────── DB row shapes used by the UI ─────────
export type ItineraryItemRow = {
  id: string;
  trip_id: string;
  day_index: number;
  sort_order: number;
  time_slot: (typeof TIME_SLOTS)[number];
  title: string;
  emoji: string;
  category: string | null;
  place_id: string | null;
  address: string | null;
  rating: number | null;
  review_count: number | null;
  est_cost: number | null;
  duration_min: number | null;
  lat: number | null;
  lng: number | null;
  why_for_you: string | null;
  locked: boolean;
  stop_id?: string | null;
  /** When the row was created = when its place passed the freshness check. */
  created_at?: string;
  /** After-trip rating: 1 = 👍, -1 = 👎. */
  feedback?: 1 | -1 | null;
  /** Bookable experiences (e.g. Viator): where to book; the affiliate link is kept as given. */
  booking_url?: string | null;
  provider?: string | null;
};

export type TripStopRow = {
  id: string;
  trip_id: string;
  position: number;
  place_name: string;
  country_name: string | null;
  country_code: string | null;
  flag: string | null;
  lat: number | null;
  lng: number | null;
  days: number;
  budget: number | null;
  day_themes?: { day_index: number; theme: string; neighborhood: string }[];
  ideas?: IdeaPlace[];
  arrival?: StopArrival | null;
};

/** How the traveller gets into a stop. `option.cost` is in the trip currency; `costUsd` ranges are USD. */
export type StopArrival = {
  from: string;
  to: string;
  option: LegOption & { cost: number };
  options: LegOption[];
};

/** A vetted place the generator found but didn't use; shown in the Ideas tray. */
export type IdeaPlace = {
  place_id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  rating: number;
  review_count: number;
  emoji: string;
  category: string;
  role: "breakfast" | "food" | "night" | "sight";
  /** Set when the place is beyond the day limit: travel minutes each way from the stop's centre. */
  day_trip_min?: number | null;
  /** For a day trip: a fetched food place near it, suggested with it so the day needn't return to the city for lunch. */
  food_near?: Omit<IdeaPlace, "day_trip_min" | "food_near"> | null;
};

export type BookingRow = {
  id: string;
  trip_id: string;
  type: "flight" | "hotel";
  provider: string | null;
  confirmation_no: string | null;
  start_at: string | null;
  end_at: string | null;
  origin: string | null;
  destination: string | null;
  address: string | null;
};

export type TripRow = {
  id: string;
  destination: string;
  start_date: string | null;
  days: number;
  budget: number;
  currency: string;
  cover_emoji: string;
  status: "draft" | "generating" | "ready" | "error";
  summary: string | null;
  day_themes: { day_index: number; theme: string; neighborhood: string; stop_id?: string }[];
  budget_style?: string | null;
  title?: string | null;
  saved_at?: string | null;
  created_at?: string;
  share_token?: string | null;
  rated_at?: string | null;
};
