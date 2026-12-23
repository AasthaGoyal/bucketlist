import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Gemini gets one 20 s budget per plan (22 Dec 2026): both calls share it, the Places searches in between don't
 * use it up, and when it runs out the call is abandoned so the rules engine can take over.
 */
const calls: { label: string; timeoutMs: number }[] = [];
let answerQueries = true;

vi.mock("@google/genai", async (importOriginal) => {
  const real = await importOriginal<typeof import("@google/genai")>();
  class GoogleGenAI {
    models = {
      generateContent: vi.fn(async (params: { config: { systemInstruction?: string; abortSignal: AbortSignal } }) => {
        const label = params.config.systemInstruction?.includes("search") ? "queries" : "plan";
        const signal = params.config.abortSignal;
        if (label === "queries" && answerQueries) return { text: JSON.stringify({ queries: ["museums in Ljubljana"] }) };
        // Gemini hangs (as it did on 22 Dec): wait for the abort
        return new Promise((_, reject) => signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));
      }),
    };
  }
  return { ...real, GoogleGenAI };
});

vi.mock("@/lib/ai/shared", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/ai/shared")>();
  const place = { place_id: "p1", name: "Ljubljana Castle", lat: 46.05, lng: 14.51 };
  return {
    ...real,
    QUERY_SYSTEM: "Suggest search queries",
    // the Places searches take a while; that time must not come out of Gemini's budget
    gatherCandidates: vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 300));
      return new Map([["p1", place]]);
    }),
    reachable: vi.fn(async (places: Map<string, unknown>) => places),
    candidatesForPrompt: vi.fn(() => []),
  };
});

const spy = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => {
  calls.push({ label: calls.length ? "plan" : "queries", timeoutMs: ms });
  const c = new AbortController();
  setTimeout(() => c.abort(), 10); // run the clock out at once
  return c.signal;
});

const profile = { traveler_types: [], interests: [], pace: "balanced" as const, budget_style: "mid" as const };
const trip = { destination: "Ljubljana", days: 3, budget: 0, currency: "NZD" };

describe("Gemini 20 s budget", () => {
  beforeEach(() => {
    calls.length = 0;
    spy.mockClear();
    vi.stubEnv("GEMINI_API_KEY", "test");
  });

  it("gives up on a hanging first call within 10 s and reports Gemini as unavailable", async () => {
    answerQueries = false;
    const { geminiProvider, GEMINI_BUDGET_MS, QUERIES_LIMIT_MS } = await import("@/lib/ai/gemini");
    expect(GEMINI_BUDGET_MS).toBe(20_000);
    expect(QUERIES_LIMIT_MS).toBe(10_000);
    await expect(geminiProvider.generateItinerary(profile, trip)).rejects.toThrow("didn't respond in time");
    expect(calls).toHaveLength(1);
    expect(calls[0].timeoutMs).toBeLessThanOrEqual(10_000);
    expect(calls[0].timeoutMs).toBeGreaterThan(9_000);
  });

  it("gives the plan call what's left of the 20 s, not counting the Places searches", async () => {
    answerQueries = true;
    const { geminiProvider } = await import("@/lib/ai/gemini");
    await expect(geminiProvider.generateItinerary(profile, trip)).rejects.toThrow("didn't respond in time");
    expect(calls.map((c) => c.label)).toEqual(["queries", "plan"]);
    // the 300 ms of Places searching is added back, so the plan still has (almost) the whole budget
    expect(calls[1].timeoutMs).toBeGreaterThan(19_500);
    expect(calls[1].timeoutMs).toBeLessThanOrEqual(20_000);
  });
});

describe("build progress steps", () => {
  it("moves from finding places to building the days as time passes", async () => {
    const { buildStep, BUILD_STEPS } = await import("@/components/itinerary/TripView");
    expect(BUILD_STEPS[buildStep(0)].label).toBe("Finding places");
    expect(BUILD_STEPS[buildStep(8)].label).toBe("Checking reviews and opening hours");
    expect(BUILD_STEPS[buildStep(15)].label).toBe("Building your days");
    expect(BUILD_STEPS[buildStep(90)].label).toBe("Final touches");
  });
});

describe("Gemini call log", () => {
  it("records each call with its duration and outcome, and saves them after the request", async () => {
    answerQueries = false;
    vi.stubEnv("GEMINI_API_KEY", "test");
    const { geminiProvider } = await import("@/lib/ai/gemini");
    const { withGeminiLog } = await import("@/lib/ai/call-log");
    const insert = vi.fn().mockResolvedValue({ error: null });
    const supabase = { from: vi.fn(() => ({ insert })) };
    await expect(withGeminiLog(supabase as never, () => geminiProvider.generateItinerary(profile, trip))).rejects.toThrow();
    expect(supabase.from).toHaveBeenCalledWith("ai_calls");
    const rows = insert.mock.calls[0][0];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: "queries", outcome: "timeout", model: expect.any(String) });
    expect(rows[0].duration_ms).toBeGreaterThanOrEqual(0);
    expect(rows[0]).not.toHaveProperty("user_id"); // the database fills it in from the session
  });

  it("never fails the request when the table is missing", async () => {
    answerQueries = true;
    const { withGeminiLog } = await import("@/lib/ai/call-log");
    const { geminiCalls } = await import("@/lib/ai/gemini");
    const insert = vi.fn().mockResolvedValue({ error: { message: "relation \"ai_calls\" does not exist" } });
    const out = await withGeminiLog({ from: () => ({ insert }) } as never, async () => {
      geminiCalls.getStore()!.push({ label: "plan", model: "m", duration_ms: 5, outcome: "ok", limit_ms: 20000, prompt_chars: 1, tokens_in: 1, tokens_out: 1, tokens_thinking: 0 });
      return "plan built";
    });
    expect(out).toBe("plan built");
  });
});
