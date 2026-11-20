import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import type { ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { defaultTripTitle } from "@/lib/itinerary";
import { COUNTRIES } from "@/lib/guide/destinations";
import { TripCover } from "@/components/itinerary/TripCover";
import { ReviewList } from "./ReviewList";

export const metadata = { title: "How was your trip?" };

export default async function ReviewTripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getUser();
  const { data: trip } = await supabase.from("trips").select("*").eq("id", id).single<TripRow>();
  if (!trip) notFound();
  const [{ data: items }, { data: stops }] = await Promise.all([
    supabase.from("itinerary_items").select("*").eq("trip_id", id).order("day_index").order("sort_order"),
    supabase.from("trip_stops").select("*").eq("trip_id", id).order("position"),
  ]);
  const st = (stops ?? []) as TripStopRow[];
  // countries we can colour in on the Dream map (map codes come from the guide)
  const countries = [...new Map(
    st.map((s) => COUNTRIES.find((c) => c.iso2 === s.country_code || c.name === s.country_name)).filter((c) => !!c).map((c) => [c!.code, { code: c!.code, name: c!.name }]),
  ).values()];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <TripCover trip={trip} stops={st}>
        <h1 className="font-display text-4xl font-semibold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)] sm:text-5xl">
          How was {trip.title || defaultTripTitle(trip, st)}?
        </h1>
      </TripCover>
      <ReviewList
        tripId={trip.id}
        items={((items ?? []) as ItineraryItemRow[]).filter((i) => i.place_id && i.category !== "transport")}
        countries={countries}
      />
    </div>
  );
}
