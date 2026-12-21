/**
 * Claude provider (Anthropic API). Not the default; set AI_PROVIDER=claude and ANTHROPIC_API_KEY to use it.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { searchVettedPlaces } from "../places";
import { BookingsExtractionSchema, ItineraryActivitySchema, ItinerarySchema } from "../schemas";
import {
  BOOKING_INSTRUCTION,
  PLAN_SYSTEM,
  ProviderUnavailableError,
  QUERY_SYSTEM,
  QuerySuggestionsSchema,
  candidatesForPrompt,
  describeTraveler,
  describeTrip,
  gatherCandidates,
  reachable,
  placeForTool,
  sanitizeItinerary,
  type ItineraryProvider,
} from "./shared";

const MODEL = "claude-opus-5-5";

// Server-side refusal fallback: a declined request is re-run on a fallback model inside the same call.
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

let _client: Anthropic | null = null;
const client = () => (_client ??= new Anthropic());

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      throw new ProviderUnavailableError(err.message);
    }
    throw err;
  }
}

export const claudeProvider: ItineraryProvider = {
  name: "claude",

  /** One-pass pipeline: search ideas → parallel Places searches → one planning call. */
  generateItinerary: (profile, trip, bookingsNote) =>
    guard(async () => {
      const context = `Traveler profile:\n${describeTraveler(profile)}\n\nTrip:\n${describeTrip(trip, bookingsNote)}`;

      const ideas = await client().beta.messages.parse({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: "low", format: betaZodOutputFormat(QuerySuggestionsSchema) },
        system: QUERY_SYSTEM,
        ...FALLBACK,
        messages: [{ role: "user", content: context }],
      });
      const places = await gatherCandidates(profile, trip, ideas.parsed_output?.queries ?? []);
      if (places.size === 0) throw new Error("No live places found for this destination.");
      const offered = await reachable(places, trip);

      const planned = await client().beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: "medium", format: betaZodOutputFormat(ItinerarySchema) },
        system: PLAN_SYSTEM,
        ...FALLBACK,
        messages: [{ role: "user", content: `${context}\n\nVetted candidates (JSON):\n${JSON.stringify(candidatesForPrompt(offered, trip.exclude_place_ids))}` }],
      });
      if (planned.stop_reason === "refusal") throw new Error("The request was declined.");
      if (!planned.parsed_output) throw new Error("Could not build an itinerary.");
      return { itinerary: sanitizeItinerary(planned.parsed_output, offered, trip.days, trip.exclude_place_ids), places };
    }),

  suggestSwap: (profile, destination, current, exclude) =>
    guard(async () => {
      const { vetted } = await searchVettedPlaces(`${current.category ?? current.title} near ${current.address || destination}`);
      const options = vetted.filter((p) => !exclude.includes(p.place_id)).slice(0, 8);
      if (!options.length) throw new Error("No fresh alternatives found nearby.");
      const res = await client().beta.messages.parse({
        model: MODEL,
        max_tokens: 4000,
        output_config: { effort: "low", format: betaZodOutputFormat(ItineraryActivitySchema) },
        ...FALLBACK,
        messages: [{
          role: "user",
          content: `Traveler profile:\n${describeTraveler(profile)}\n\nPick the single best alternative to "${current.title}" (${current.category}) for the ${current.time_slot} in ${destination}, with time_slot "${current.time_slot}":\n${JSON.stringify(options.map(placeForTool))}`,
        }],
      });
      const activity = res.parsed_output;
      const place = activity ? options.find((p) => p.place_id === activity.place_id) ?? null : null;
      if (!activity || !place) throw new Error("Could not suggest an alternative.");
      return { activity, place };
    }),

  extractBookings: (input) =>
    guard(async () => {
      const content: Anthropic.Beta.BetaContentBlockParam[] =
        input.kind === "text"
          ? [{ type: "text", text: `${BOOKING_INSTRUCTION}\n\n<confirmation>\n${input.text}\n</confirmation>` }]
          : input.kind === "pdf"
            ? [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: input.base64 } }, { type: "text", text: BOOKING_INSTRUCTION }]
            : [{ type: "image", source: { type: "base64", media_type: input.mediaType, data: input.base64 } }, { type: "text", text: BOOKING_INSTRUCTION }];
      const res = await client().beta.messages.parse({
        model: MODEL,
        max_tokens: 8000,
        output_config: { effort: "low", format: betaZodOutputFormat(BookingsExtractionSchema) },
        ...FALLBACK,
        messages: [{ role: "user", content }],
      });
      return res.parsed_output?.bookings ?? [];
    }),
};
