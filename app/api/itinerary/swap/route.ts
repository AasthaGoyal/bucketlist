import { NextResponse } from "next/server";
import { z } from "zod";
import { ai } from "@/lib/ai";
import { errorResponse, jsonError, loadProfile, requireUser } from "@/lib/api";
import type { ItineraryItemRow, TripRow } from "@/lib/schemas";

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

  try {
    const profile = await loadProfile(supabase, user.id);
    const { data: existing } = await supabase.from("itinerary_items").select("place_id").eq("trip_id", trip.id);
    const exclude = (existing ?? []).map((r) => r.place_id).filter(Boolean) as string[];

    const { activity, place } = await ai.suggestSwap(profile, trip.destination, item, exclude);
    const update = {
      title: activity.title,
      emoji: activity.emoji,
      category: activity.category,
      place_id: place?.place_id ?? null,
      address: place?.address ?? null,
      rating: place?.rating ?? null,
      review_count: place?.review_count ?? null,
      est_cost: activity.est_cost,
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
