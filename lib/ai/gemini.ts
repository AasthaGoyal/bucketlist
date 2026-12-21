/**
 * Gemini provider (Google AI Studio free tier). Default provider.
 * Needs GEMINI_API_KEY; model can be overridden with GEMINI_MODEL.
 */
import { ApiError, GoogleGenAI, ThinkingLevel, type Content, type Part } from "@google/genai";
import { z } from "zod";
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

// gemini-2.5-* and older are closed to new accounts; 3.8-flash is the current free-tier model.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
/** A single Gemini request that hasn't answered by now is treated as unavailable (→ rules fallback). */
const CALL_TIMEOUT_MS = 30_000;
/** These are structured tasks; light thinking is plenty and much faster. */
const THINKING = { thinkingLevel: ThinkingLevel.LOW };

let _client: { key: string; ai: GoogleGenAI } | null = null;
function client() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ProviderUnavailableError("GEMINI_API_KEY is not set");
  // Rebuild if the key changed (e.g. it was rotated in .env.local while the server is running).
  if (_client?.key !== key) _client = { key, ai: new GoogleGenAI({ apiKey: key }) };
  return _client.ai;
}

type GenerateParams = Parameters<GoogleGenAI["models"]["generateContent"]>[0];

/** generateContent with one short retry when Gemini says it's overloaded (HTTP 503). */
async function generate(params: GenerateParams) {
  try {
    return await client().models.generateContent(params);
  } catch (err) {
    if (err instanceof ApiError && err.status === 503) {
      await new Promise((r) => setTimeout(r, 3000));
      return client().models.generateContent(params);
    }
    throw err;
  }
}

/** Map quota / auth problems to ProviderUnavailableError so the app can fall back to the rules engine. */
async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError && [401, 403, 404, 429, 500, 503].includes(err.status)) {
      throw new ProviderUnavailableError(`Gemini unavailable (${err.status}): ${err.message}`);
    }
    const name = (err as Error)?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new ProviderUnavailableError("Gemini didn't respond in time");
    }
    throw err;
  }
}

function jsonSchema(schema: z.ZodType) {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>; // eslint-disable-line @typescript-eslint/no-unused-vars
  return rest;
}

/** Ask Gemini for JSON matching `schema` and validate it. */
async function generateJson<T>(schema: z.ZodType<T>, contents: Content[] | string, systemInstruction?: string, timeoutMs = CALL_TIMEOUT_MS * 1.5): Promise<T> {
  const res = await generate({
    model: MODEL,
    contents,
    config: {
      abortSignal: AbortSignal.timeout(timeoutMs),
      thinkingConfig: THINKING,
      systemInstruction,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema(schema),
    },
  });
  const text = res.text;
  if (!text) throw new Error("The AI returned an empty answer. Please try again.");
  const parsed = schema.safeParse(JSON.parse(text));
  if (!parsed.success) throw new Error("The AI returned an unexpected format. Please try again.");
  return parsed.data;
}


export const geminiProvider: ItineraryProvider = {
  name: "gemini",

  /**
   * One-pass pipeline (fast): 1 AI call for search ideas → all Places searches in parallel (with the rules engine's
   * interest searches) → 1 AI call to write the plan. Replaces the old multi-turn tool loop (up to 11 calls).
   */
  generateItinerary: (profile, trip, bookingsNote) =>
    guard(async () => {
      const context = `Traveler profile:\n${describeTraveler(profile)}\n\nTrip:\n${describeTrip(trip, bookingsNote)}`;

      const { queries } = await generateJson(QuerySuggestionsSchema, context, QUERY_SYSTEM, CALL_TIMEOUT_MS / 2);
      const places = await gatherCandidates(profile, trip, queries);
      if (places.size === 0) throw new Error("No live places found for this destination. Check the destination name or the Places API key.");
      const offered = await reachable(places, trip);

      const itinerary = await generateJson(
        ItinerarySchema,
        `${context}\n\nVetted candidates (JSON):\n${JSON.stringify(candidatesForPrompt(offered, trip.exclude_place_ids))}`,
        PLAN_SYSTEM,
      );
      return { itinerary: sanitizeItinerary(itinerary, offered, trip.days, trip.exclude_place_ids), places };
    }),

  suggestSwap: (profile, destination, current, exclude) =>
    guard(async () => {
      const { vetted } = await searchVettedPlaces(`${current.category ?? current.title} near ${current.address || destination}`);
      const options = vetted.filter((p) => !exclude.includes(p.place_id)).slice(0, 8);
      if (!options.length) throw new Error("No fresh alternatives found nearby.");
      const activity = await generateJson(
        ItineraryActivitySchema,
        `Traveler profile:\n${describeTraveler(profile)}\n\n` +
          `Pick the single best alternative to "${current.title}" (${current.category}) for the ${current.time_slot} in ${destination}. ` +
          `Use time_slot "${current.time_slot}" and one of these place_ids:\n${JSON.stringify(options.map(placeForTool))}`,
      );
      const place = options.find((p) => p.place_id === activity.place_id) ?? null;
      if (!place) throw new Error("Could not suggest an alternative.");
      return { activity, place };
    }),

  extractBookings: (input) =>
    guard(async () => {
      const parts: Part[] =
        input.kind === "text"
          ? [{ text: `${BOOKING_INSTRUCTION}\n\n<confirmation>\n${input.text}\n</confirmation>` }]
          : [
              { inlineData: { mimeType: input.kind === "pdf" ? "application/pdf" : input.mediaType, data: input.base64 } },
              { text: BOOKING_INSTRUCTION },
            ];
      const out = await generateJson(BookingsExtractionSchema, [{ role: "user", parts }]);
      return out.bookings;
    }),
};
