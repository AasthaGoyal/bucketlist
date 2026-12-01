import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import type { BookingRow, ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { TripView } from "@/components/itinerary/TripView";
import { enabledPartnerIds } from "@/lib/affiliates";

export default async function TripPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ generate?: string }>;
}) {
  const { id } = await params;
  const { generate } = await searchParams;
  const { supabase, user } = await getUser();

  // all at once (each query is a round trip); the trip decides whether the rest is shown
  const [{ data: trip }, { data: items }, { data: bookings }, { data: stops }, { data: profile }] = await Promise.all([
    supabase.from("trips").select("*").eq("id", id).single<TripRow>(),
    supabase.from("itinerary_items").select("*").eq("trip_id", id).order("day_index").order("sort_order"),
    supabase.from("bookings").select("*").eq("trip_id", id).order("start_at"),
    // trip_stops exists after migration 002; older databases just return an error → no stops
    supabase.from("trip_stops").select("*").eq("trip_id", id).order("position"),
    supabase.from("profiles").select("pace, home_country").eq("user_id", user!.id).maybeSingle(),
  ]);
  if (!trip) notFound();
  const pace = (["slow", "balanced", "packed"] as const).find((p) => p === profile?.pace) ?? "balanced";

  return (
    <TripView
      trip={trip}
      initialItems={(items ?? []) as ItineraryItemRow[]}
      initialBookings={(bookings ?? []) as BookingRow[]}
      stops={(stops ?? []) as TripStopRow[]}
      autoGenerate={generate === "1" && trip.status === "draft"}
      pace={pace}
      partners={enabledPartnerIds()}
      homeCountry={(profile?.home_country as string | null | undefined) ?? null}
    />
  );
}
