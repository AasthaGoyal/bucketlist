import type { SupabaseClient } from "@supabase/supabase-js";

/** One row of public.ai_call_stats (migration 015): one NZ day and one kind of Gemini call. */
export type GeminiStatRow = {
  day: string;
  label: string;
  calls: number;
  ok: number;
  timeouts: number;
  errors: number;
  median_ms: number;
  p90_ms: number;
};

/** What each call label means, in the words the admin page shows. */
export const CALL_LABELS: Record<string, string> = {
  queries: "Search ideas (step 1)",
  plan: "Write plan (step 2)",
  swap: "Swap an activity",
  bookings: "Read a booking",
};

/**
 * Gemini calls per day for the last `days` days, newest first. Returns null when the stats can't be read
 * (migration 015 not run, or not an admin), so the page can say so instead of failing.
 */
export async function geminiCallStats(supabase: Pick<SupabaseClient, "rpc">, days = 14): Promise<GeminiStatRow[] | null> {
  const { data, error } = await supabase.rpc("ai_call_stats", { days });
  if (error) {
    console.warn(`[gemini] call stats not read: ${error.message}`);
    return null;
  }
  return ((data ?? []) as GeminiStatRow[]).map((r) => ({
    day: String(r.day),
    label: r.label,
    calls: Number(r.calls),
    ok: Number(r.ok),
    timeouts: Number(r.timeouts),
    errors: Number(r.errors),
    median_ms: Number(r.median_ms),
    p90_ms: Number(r.p90_ms),
  }));
}

/** 4210 → "4.2 s"; under a second → "0.8 s". */
export function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}
