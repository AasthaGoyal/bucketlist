import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getUser } from "./supabase/server";
import { ProviderUnavailableError } from "./ai/shared";
import { ProfileSchema, type Profile } from "./schemas";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function requireUser() {
  const { supabase, user } = await getUser();
  return { supabase, user };
}

export async function loadProfile(
  supabase: Awaited<ReturnType<typeof getUser>>["supabase"],
  userId: string,
): Promise<Profile> {
  const { data } = await supabase.from("profiles").select("*").eq("user_id", userId).single();
  const parsed = ProfileSchema.safeParse(data ?? {});
  return parsed.success
    ? parsed.data
    : { traveler_types: [], interests: [], pace: "balanced", budget_style: "mid" };
}

/** Map SDK / app errors to a user-facing message + status. */
export function errorResponse(err: unknown) {
  if (err instanceof ProviderUnavailableError) return jsonError("The AI is resting (daily free limit reached). Try again later, or enter details manually.", 503);
  if (err instanceof Anthropic.RateLimitError) return jsonError("The AI is busy right now. Try again in a minute.", 429);
  if (err instanceof Anthropic.AuthenticationError) return jsonError("ANTHROPIC_API_KEY is missing or invalid.", 500);
  if (err instanceof Anthropic.APIError) return jsonError(`AI error (${err.status}). Please try again.`, 502);
  console.error(err);
  return jsonError((err as Error)?.message ?? "Something went wrong", 500);
}

/**
 * What past trip ratings teach us: never suggest a 👎 place again, and favour the kinds of places they 👍.
 * Quietly returns nothing if ratings aren't set up yet.
 */
export async function loadTaste(supabase: Awaited<ReturnType<typeof getUser>>["supabase"]) {
  const { data, error } = await supabase.from("itinerary_items").select("place_id, category, feedback").not("feedback", "is", null).limit(500);
  if (error || !data) return { avoid: [] as string[], loved: [] as string[] };
  return tasteFrom(data as { place_id: string | null; category: string | null; feedback: number }[]);
}

export function tasteFrom(rows: { place_id: string | null; category: string | null; feedback: number }[]) {
  const avoid = [...new Set(rows.filter((r) => r.feedback < 0 && r.place_id).map((r) => r.place_id!))];
  const score = new Map<string, number>();
  for (const r of rows) if (r.category && r.category !== "transport") score.set(r.category, (score.get(r.category) ?? 0) + r.feedback);
  const loved = [...score.entries()].filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  return { avoid, loved };
}
