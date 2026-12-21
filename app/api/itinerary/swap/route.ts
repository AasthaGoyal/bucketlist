import { NextResponse } from "next/server";
import { z } from "zod";
import { ai } from "@/lib/ai";
import { withGeminiLog } from "@/lib/ai/call-log";
import { errorResponse, jsonError, loadProfile, requireUser } from "@/lib/api";
import type { ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { toursNear } from "@/lib/viator";
import { fitTours, reasonFor, tourRow } from "@/lib/tour-picks";
import { LIMIT_MESSAGES, claimUsage } from "@/lib/usage";
import { hasBudget, settleCost } from "@/lib/prices";

export const maxDuration = 60;

const Body = z.object({ item_id: z.string().uuid() });

export async function POST(req: Request) {
  const { supabase, user } = await requireUser();
  if (!user) return jsonError("Not signed in", 401);

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return jsonError("item_id required");

  const { data: item } = await supabase.from("itinerary_items").select("*").eq("id", body.data.item_id).single<ItineraryItemRow>();
  if (!item) return jsonError("Item not found", 404);
  const { data: trip } = await supabase.from("trips").select("*").eq("id", item.trip_id).single<TripRow>();
  if (!trip) return jsonError("Trip not found", 404);
  if (!(await claimUsage(supabase, "rebuild"))) return jsonError(LIMIT_MESSAGES.rebuild, 429);

  try {
    const profile = await loadProfile(supabase, user.id);

    // 🎟️ A tour swaps for the next-best tour for this stop.
    if (item.provider === "viator") {
      const { data: stop } = item.stop_id
        ? await supabase.from("trip_stops").select("*").eq("id", item.stop_id).single<TripStopRow>()
        : { data: null };
      const { data: inTrip } = await supabase.from("itinerary_items").select("booking_url").eq("trip_id", trip.id);
      const tours = await toursNear(stop?.place_name ?? trip.destination, stop?.lat ?? null, stop?.lng ?? null, trip.currency);
      const opts = { currency: trip.currency, already: (inTrip ?? []).map((r) => r.booking_url ?? "").filter(Boolean), stopName: stop?.place_name };
      const prefs = { ...profile, budget_style: trip.budget_style ?? profile.budget_style };
      const best = fitTours(tours, prefs, opts)[0];
      // nothing matching their vibe? fall back to the best-rated other tour
      const other = best ?? fitTours(tours, { ...prefs, traveler_types: [], interests: ["tour"] }, opts)[0];
      if (!other) return jsonError("No other tour fits here", 404);
      const row = tourRow(other.exp, {
        trip_id: trip.id, stop_id: item.stop_id ?? null, day_index: item.day_index, sort_order: item.sort_order,
        time_slot: item.time_slot, tripCurrency: trip.currency, why: best ? reasonFor(best) : undefined,
      });
      const { data: updated, error } = await supabase.from("itinerary_items").update(row).eq("id", item.id).select().single();
      if (error) throw new Error(error.message);
      return NextResponse.json({ item: updated });
    }

    const { data: existing } = await supabase.from("itinerary_items").select("place_id").eq("trip_id", trip.id);
    const exclude = (existing ?? []).map((r) => r.place_id).filter(Boolean) as string[];

    const { activity, place } = await withGeminiLog(supabase, () => ai.suggestSwap(profile, trip.destination, item, exclude));
    const update = {
      title: activity.title,
      emoji: activity.emoji,
      category: activity.category,
      place_id: place?.place_id ?? null,
      address: place?.address ?? null,
      rating: place?.rating ?? null,
      review_count: place?.review_count ?? null,
      est_cost: settleCost(activity.est_cost, place?.price_level, hasBudget(trip.budget), activity.category),
      duration_min: activity.duration_min,
      lat: place?.lat ?? null,
      lng: place?.lng ?? null,
      why_for_you: activity.why_for_you,
    };
    const { data: updated, error } = await supabase.from("itinerary_items").update(update).eq("id", item.id).select().single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ item: updated });
  } catch (err) {
    return errorResponse(err);
  }
}
