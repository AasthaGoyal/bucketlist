/**
 * Picks the AI provider from AI_PROVIDER (gemini | claude | rules; default gemini) and
 * falls back to the no-AI rules engine when the AI is out of quota or unavailable.
 */
import { claudeProvider } from "./claude";
import { geminiProvider } from "./gemini";
import { rulesProvider } from "./rules";
import { ProviderUnavailableError, type BookingInput, type ItineraryProvider } from "./shared";

export { ProviderUnavailableError } from "./shared";
export type { BookingInput } from "./shared";

function primary(): ItineraryProvider {
  switch ((process.env.AI_PROVIDER ?? "gemini").toLowerCase()) {
    case "claude":
      return claudeProvider;
    case "rules":
      return rulesProvider;
    default:
      return geminiProvider;
  }
}

/**
 * "Circuit breaker": after the AI times out / is overloaded, skip it for a while and go straight to the
 * rules engine, instead of making every request wait for another timeout.
 */
export const AI_COOLDOWN_MS = 5 * 60_000;
let aiDownUntil = 0;

export function aiHealth() {
  return { down: Date.now() < aiDownUntil, until: aiDownUntil };
}
/** Test helper / manual reset. */
export function resetAiHealth() {
  aiDownUntil = 0;
}

async function withFallback<T>(run: (p: ItineraryProvider) => Promise<T>): Promise<T & { provider: string; fallback: boolean }> {
  const p = primary();
  if (p !== rulesProvider && Date.now() < aiDownUntil) {
    return { ...(await run(rulesProvider)), provider: rulesProvider.name, fallback: true };
  }
  try {
    return { ...(await run(p)), provider: p.name, fallback: false };
  } catch (err) {
    if (err instanceof ProviderUnavailableError && p !== rulesProvider) {
      aiDownUntil = Date.now() + AI_COOLDOWN_MS;
      console.warn(`[ai] ${p.name} unavailable, using rules engine for ${AI_COOLDOWN_MS / 60000} min: ${err.message}`);
      return { ...(await run(rulesProvider)), provider: rulesProvider.name, fallback: true };
    }
    throw err;
  }
}

export const ai = {
  generateItinerary: (...args: Parameters<ItineraryProvider["generateItinerary"]>) =>
    withFallback((p) => p.generateItinerary(...args)),

  suggestSwap: (...args: Parameters<ItineraryProvider["suggestSwap"]>) => withFallback((p) => p.suggestSwap(...args)),

  /** No rules fallback here: reading an email needs an AI. */
  async extractBookings(input: BookingInput) {
    const p = primary();
    if (!p.extractBookings) throw new ProviderUnavailableError("Reading booking emails needs an AI provider.");
    return p.extractBookings(input);
  },
};
