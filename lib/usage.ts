/**
 * Protects against API costs (Google Places is the only paid API; see docs in the Phase 3 notes).
 *  - per-person daily limits (rolling 24 h), claimed atomically in Supabase (migration 011)
 *  - one shared daily cap on live Google Places searches: MAX_DAILY_PLACES_CALLS (default below)
 * If the migration isn't there yet, limits fail OPEN (log a warning, let the request through).
 */
type Rpc = { rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> };

export const USER_LIMITS = {
  /** whole-trip itinerary builds (all stops of one build count once) */
  trip: 10,
  /** single-day rebuilds and card swaps: each one runs fresh place searches */
  rebuild: 40,
  /** "find a place" lookups on the map / hotel pins */
  lookup: 100,
} as const;
export type UsageKind = keyof typeof USER_LIMITS;

export const LIMIT_MESSAGES: Record<UsageKind, string> = {
  trip: `You've built ${USER_LIMITS.trip} itineraries in the last 24 hours, which is today's limit for keeping Bucketlist free 🧳 You can still edit, reorder and lock places, and new builds open up again tomorrow.`,
  rebuild: `You've rebuilt or swapped ${USER_LIMITS.rebuild} times in the last 24 hours, which is today's limit 🎲 You can still drag, lock and remove places, and rebuilds open up again tomorrow.`,
  lookup: `You've searched for ${USER_LIMITS.lookup} places in the last 24 hours, which is today's limit 🔎 Please try again tomorrow.`,
};

/** Claims one use; false = over the limit. `tripId` makes parallel stop builds of one trip count once. */
export async function claimUsage(supabase: Rpc, kind: UsageKind, tripId?: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("claim_usage", { p_kind: kind, p_max: USER_LIMITS[kind], p_trip: tripId ?? null });
    if (error) {
      console.warn(`[usage] limit check skipped (${kind}): ${error.message}`);
      return true;
    }
    return data !== false;
  } catch (e) {
    console.warn(`[usage] limit check skipped (${kind}): ${(e as Error).message}`);
    return true;
  }
}

/**
 * Daily cap on live Google Places searches. Default 35/day ≈ 1,050/month: Google's 1,000 free searches
 * plus ~50 paid (≈ US$2), inside the $5/month Google Cloud budget. Raise it in Vercel (MAX_DAILY_PLACES_CALLS)
 * as traffic (and income) grows, and keep Google's own daily quota above it.
 */
export const DEFAULT_MAX_DAILY_PLACES_CALLS = 35;

export function maxDailyPlacesCalls(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.MAX_DAILY_PLACES_CALLS);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : DEFAULT_MAX_DAILY_PLACES_CALLS;
}

export class PlacesCapReachedError extends Error {
  constructor(public cap: number) {
    super(`Daily Google Places cap reached (${cap}); serving cached results only`);
    this.name = "PlacesCapReachedError";
  }
}

let capHitDay = "";
const today = () => new Date().toISOString().slice(0, 10);

/** True once today's cap was hit in this server process (cheap check, no database call). */
export function placesCapHitToday() {
  return capHitDay === today();
}

/** Counts one live search; throws PlacesCapReachedError when today's cap is used up. */
export async function spendPlacesCall(supabase: Rpc | null): Promise<void> {
  const cap = maxDailyPlacesCalls();
  if (placesCapHitToday()) throw new PlacesCapReachedError(cap);
  if (!supabase) return; // no request context (tests/scripts): can't count
  try {
    const { data, error } = await supabase.rpc("bump_usage", { p_kind: "places", p_n: 1 });
    if (error) {
      console.warn(`[usage] places counter unavailable: ${error.message}`);
      return;
    }
    if (typeof data === "number" && data > cap) {
      if (capHitDay !== today()) console.warn(`[usage] ⚠️ Google Places daily cap of ${cap} reached: serving cached results only until midnight UTC`);
      capHitDay = today();
      throw new PlacesCapReachedError(cap);
    }
  } catch (e) {
    if (e instanceof PlacesCapReachedError) throw e;
    console.warn(`[usage] places counter unavailable: ${(e as Error).message}`);
  }
}
