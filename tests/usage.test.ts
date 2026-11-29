import { describe, expect, it, vi } from "vitest";
import { USER_LIMITS, claimUsage, maxDailyPlacesCalls, placesCapHitToday, spendPlacesCall, PlacesCapReachedError } from "@/lib/usage";
import { cached } from "@/lib/places-cache";

const rpcReturning = (data: unknown, error: { message: string } | null = null) => ({ rpc: vi.fn(async () => ({ data, error })) });

describe("per-person limits", () => {
  it("passes the right limit and trip to Supabase", async () => {
    const sb = rpcReturning(true);
    expect(await claimUsage(sb, "trip", "t1")).toBe(true);
    expect(sb.rpc).toHaveBeenCalledWith("claim_usage", { p_kind: "trip", p_max: USER_LIMITS.trip, p_trip: "t1" });
  });
  it("blocks when over the limit", async () => {
    expect(await claimUsage(rpcReturning(false), "rebuild")).toBe(false);
  });
  it("fails open if the migration isn't there", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await claimUsage(rpcReturning(null, { message: "function claim_usage does not exist" }), "lookup")).toBe(true);
    warn.mockRestore();
  });
});

describe("daily Google Places cap", () => {
  it("reads MAX_DAILY_PLACES_CALLS, with a safe default", () => {
    expect(maxDailyPlacesCalls({})).toBe(35);
    expect(maxDailyPlacesCalls({ MAX_DAILY_PLACES_CALLS: "250" })).toBe(250);
    expect(maxDailyPlacesCalls({ MAX_DAILY_PLACES_CALLS: "lots" })).toBe(35);
  });
  it("lets calls through under the cap, then stops them for the rest of the day", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(spendPlacesCall(rpcReturning(5))).resolves.toBeUndefined();
    expect(placesCapHitToday()).toBe(false);
    await expect(spendPlacesCall(rpcReturning(36))).rejects.toBeInstanceOf(PlacesCapReachedError);
    expect(placesCapHitToday()).toBe(true);
    // no database call needed once the cap is known to be hit
    const sb = rpcReturning(1);
    await expect(spendPlacesCall(sb)).rejects.toBeInstanceOf(PlacesCapReachedError);
    expect(sb.rpc).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("cache serves an older copy when live searches are capped", () => {
  it("returns the stale value instead of failing", async () => {
    await cached("stale-test", async () => ["old"], 60_000);
    const v = await cached("stale-test", async () => { throw new PlacesCapReachedError(35); }, 0, { staleOn: (e) => e instanceof PlacesCapReachedError });
    expect(v).toEqual(["old"]);
  });
  it("other errors still fail", async () => {
    await cached("stale-test-2", async () => ["old"], 60_000);
    await expect(cached("stale-test-2", async () => { throw new Error("boom"); }, 0, { staleOn: (e) => e instanceof PlacesCapReachedError })).rejects.toThrow("boom");
  });
});
