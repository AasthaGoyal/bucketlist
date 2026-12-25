import { describe, expect, it, vi } from "vitest";
import { geminiCallStats, seconds } from "@/lib/ai/call-stats";

const rpcReturning = (data: unknown, error: { message: string } | null = null) => ({ rpc: vi.fn(async () => ({ data, error })) });

describe("Gemini call stats", () => {
  it("asks for 14 days and turns Postgres numbers into numbers", async () => {
    const sb = rpcReturning([{ day: "2026-12-24", label: "queries", calls: "5", ok: "4", timeouts: "1", errors: "0", median_ms: 4210, p90_ms: 9800 }]);
    const rows = await geminiCallStats(sb as never);
    expect(sb.rpc).toHaveBeenCalledWith("ai_call_stats", { days: 14 });
    expect(rows).toEqual([{ day: "2026-12-24", label: "queries", calls: 5, ok: 4, timeouts: 1, errors: 0, median_ms: 4210, p90_ms: 9800 }]);
  });
  it("returns an empty list when there were no calls", async () => {
    expect(await geminiCallStats(rpcReturning(null) as never)).toEqual([]);
  });
  it("returns null instead of failing when the stats can't be read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await geminiCallStats(rpcReturning(null, { message: "function ai_call_stats does not exist" }) as never)).toBeNull();
    warn.mockRestore();
  });
  it("shows durations in seconds", () => {
    expect(seconds(4210)).toBe("4.2 s");
    expect(seconds(800)).toBe("0.8 s");
    expect(seconds(0)).toBe("0.0 s");
  });
});
