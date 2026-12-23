/**
 * Gemini provider (Google AI Studio free tier). Default provider.
 * Needs GEMINI_API_KEY; model can be overridden with GEMINI_MODEL.
 */
import { AsyncLocalStorage } from "node:async_hooks";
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
/**
 * Gemini gets this long in total per plan (both calls together; Places searches don't count). When it runs out the
 * build goes straight to the rules engine. On 22 Dec 2026 every Gemini model on our free-tier key either hung or
 * answered 503 "high demand" even for a one-word prompt, so waiting longer only made visitors wait.
 */
export const GEMINI_BUDGET_MS = 20_000;
/**
 * The first call (search ideas, a ~1,000-character prompt) may use only this much of the budget, so a Gemini that
 * hangs falls back in about 11 s instead of 21 s. Preview tests on 24 Dec 2026: with the whole budget, hung builds
 * took 22 s against 16 s on the old code. Check ai_call_stats for how long a successful "queries" call takes.
 */
export const QUERIES_LIMIT_MS = 10_000;
/** Reading a booking email has no rules fallback, so it may wait longer. */
const BOOKINGS_TIMEOUT_MS = 45_000;
/** Don't start (or retry) a call with less than this left: it can't finish in time. */
const MIN_CALL_MS = 3_000;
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

/** generateContent with one short retry when Gemini says it's overloaded (HTTP 503), if the deadline allows. */
async function generate(params: GenerateParams, deadline: number) {
  try {
    return await client().models.generateContent(params);
  } catch (err) {
    if (err instanceof ApiError && err.status === 503 && deadline - Date.now() > 3000 + MIN_CALL_MS) {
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

/** One Gemini call, as saved to public.ai_calls (migration 015) for the weekly report. */
export type GeminiCall = {
  label: string; model: string; duration_ms: number; outcome: string; limit_ms: number; prompt_chars: number;
  tokens_in: number | null; tokens_out: number | null; tokens_thinking: number | null;
};
/** Collects the Gemini calls made during one request: `geminiCalls.run([], () => ...)`, then save the array. */
export const geminiCalls = new AsyncLocalStorage<GeminiCall[]>();

/** How a Gemini call ended, for the `[gemini]` log line. */
function outcomeOf(err: unknown): string {
  if (err instanceof ApiError) return `error ${err.status}`;
  const name = (err as Error)?.name;
  return name === "TimeoutError" || name === "AbortError" ? "timeout" : "error";
}

/**
 * Ask Gemini for JSON matching `schema` and validate it. Logs one line per call (duration, outcome, prompt size and
 * token counts) so timeouts can be counted: `[gemini] plan · 8123ms · ok · prompt 41000 chars · tokens 9800 in / 2100 out / 300 thinking`.
 */
async function generateJson<T>(label: string, schema: z.ZodType<T>, contents: Content[] | string, systemInstruction: string | undefined, deadline: number): Promise<T> {
  const t0 = Date.now();
  const timeoutMs = deadline - t0;
  if (timeoutMs < MIN_CALL_MS) {
    console.log(`[gemini] ${label} · ${MODEL} · 0ms · timeout · limit ${Math.max(0, timeoutMs)}ms · not started`);
    geminiCalls.getStore()?.push({ label, model: MODEL, duration_ms: 0, outcome: "timeout", limit_ms: Math.max(0, timeoutMs), prompt_chars: 0, tokens_in: null, tokens_out: null, tokens_thinking: null });
    throw new ProviderUnavailableError("Gemini didn't respond in time");
  }
  const chars = (typeof contents === "string" ? contents.length : JSON.stringify(contents).length) + (systemInstruction?.length ?? 0);
  let outcome = "ok";
  let usage = "";
  let tokens: Pick<GeminiCall, "tokens_in" | "tokens_out" | "tokens_thinking"> = { tokens_in: null, tokens_out: null, tokens_thinking: null };
  try {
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
    }, deadline);
    const u = res.usageMetadata;
    if (u) tokens = { tokens_in: u.promptTokenCount ?? null, tokens_out: u.candidatesTokenCount ?? null, tokens_thinking: u.thoughtsTokenCount ?? null };
    if (u) usage = ` · tokens ${u.promptTokenCount ?? 0} in / ${u.candidatesTokenCount ?? 0} out / ${u.thoughtsTokenCount ?? 0} thinking`;
    const text = res.text;
    if (!text) throw new Error("The AI returned an empty answer. Please try again.");
    const parsed = schema.safeParse(JSON.parse(text));
    if (!parsed.success) throw new Error("The AI returned an unexpected format. Please try again.");
    return parsed.data;
  } catch (err) {
    outcome = outcomeOf(err);
    throw err;
  } finally {
    geminiCalls.getStore()?.push({ label, model: MODEL, duration_ms: Date.now() - t0, outcome, limit_ms: timeoutMs, prompt_chars: chars, ...tokens });
    console.log(`[gemini] ${label} · ${MODEL} · ${Date.now() - t0}ms · ${outcome} · limit ${timeoutMs}ms · prompt ${chars} chars${usage}`);
  }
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

      // one 20 s budget for both calls; the Places searches in between don't use it up
      let deadline = Date.now() + GEMINI_BUDGET_MS;
      const { queries } = await generateJson("queries", QuerySuggestionsSchema, context, QUERY_SYSTEM, Math.min(deadline, Date.now() + QUERIES_LIMIT_MS));
      const tPlaces = Date.now();
      const places = await gatherCandidates(profile, trip, queries);
      deadline += Date.now() - tPlaces;
      if (places.size === 0) throw new Error("No live places found for this destination. Check the destination name or the Places API key.");
      const offered = await reachable(places, trip);

      const itinerary = await generateJson(
        "plan",
        ItinerarySchema,
        `${context}\n\nVetted candidates (JSON):\n${JSON.stringify(candidatesForPrompt(offered, trip.exclude_place_ids))}`,
        PLAN_SYSTEM,
        deadline,
      );
      return { itinerary: sanitizeItinerary(itinerary, offered, trip.days, trip.exclude_place_ids), places };
    }),

  suggestSwap: (profile, destination, current, exclude) =>
    guard(async () => {
      const { vetted } = await searchVettedPlaces(`${current.category ?? current.title} near ${current.address || destination}`);
      const options = vetted.filter((p) => !exclude.includes(p.place_id)).slice(0, 8);
      if (!options.length) throw new Error("No fresh alternatives found nearby.");
      const activity = await generateJson(
        "swap",
        ItineraryActivitySchema,
        `Traveler profile:\n${describeTraveler(profile)}\n\n` +
          `Pick the single best alternative to "${current.title}" (${current.category}) for the ${current.time_slot} in ${destination}. ` +
          `Use time_slot "${current.time_slot}" and one of these place_ids:\n${JSON.stringify(options.map(placeForTool))}`,
        undefined,
        Date.now() + GEMINI_BUDGET_MS,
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
      const out = await generateJson("bookings", BookingsExtractionSchema, [{ role: "user", parts }], undefined, Date.now() + BOOKINGS_TIMEOUT_MS);
      return out.bookings;
    }),
};
