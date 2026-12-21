import type { SupabaseClient } from "@supabase/supabase-js";
import { geminiCalls, type GeminiCall } from "./gemini";

/**
 * Runs `fn` while recording its Gemini calls, then saves them to public.ai_calls (migration 015) for the weekly
 * report. Saving never fails the request: if the table isn't there yet (migration not run), it's skipped.
 */
export async function withGeminiLog<T>(supabase: SupabaseClient, fn: () => Promise<T>): Promise<T> {
  const calls: GeminiCall[] = [];
  try {
    return await geminiCalls.run(calls, fn);
  } finally {
    if (calls.length) {
      const { error } = await supabase.from("ai_calls").insert(calls);
      if (error) console.warn(`[gemini] call log not saved: ${error.message}`);
    }
  }
}
