import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/gemini", async () => {
  const { ProviderUnavailableError } = await import("@/lib/ai/shared");
  return {
    geminiProvider: {
      name: "gemini",
      generateItinerary: vi.fn().mockRejectedValue(new ProviderUnavailableError("quota")),
      suggestSwap: vi.fn(),
      extractBookings: vi.fn(),
    },
  };
});
vi.mock("@/lib/ai/rules", () => ({
  rulesProvider: {
    name: "rules",
    generateItinerary: vi.fn().mockResolvedValue({ itinerary: { cover_emoji: "🧳", summary: "", days: [] }, places: new Map() }),
    suggestSwap: vi.fn(),
  },
}));

describe("provider fallback", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("uses the rules engine when Gemini is out of quota", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    const { ai } = await import("@/lib/ai");
    const res = await ai.generateItinerary(
      { traveler_types: [], interests: [], pace: "balanced", budget_style: "mid" },
      { destination: "Lisbon", days: 1, budget: 100, currency: "EUR" },
    );
    expect(res.provider).toBe("rules");
    expect(res.fallback).toBe(true);
  });
});

describe("AI cooldown (circuit breaker)", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("after one failure, skips the AI and goes straight to rules", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    const { ai, aiHealth, resetAiHealth } = await import("@/lib/ai");
    const { geminiProvider } = await import("@/lib/ai/gemini");
    resetAiHealth();
    const profile = { traveler_types: [], interests: [], pace: "balanced" as const, budget_style: "mid" as const };
    const trip = { destination: "Lisbon", days: 1, budget: 100, currency: "EUR" };
    const calls = (geminiProvider.generateItinerary as ReturnType<typeof vi.fn>).mock.calls.length;
    await ai.generateItinerary(profile, trip); // gemini fails → marks AI down
    expect(aiHealth().down).toBe(true);
    const res = await ai.generateItinerary(profile, trip); // should not even try gemini
    expect(res.provider).toBe("rules");
    expect((geminiProvider.generateItinerary as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls + 1);
    resetAiHealth();
  });
});
