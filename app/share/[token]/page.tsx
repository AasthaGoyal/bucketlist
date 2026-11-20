import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { defaultTripTitle } from "@/lib/itinerary";
import { ReadOnlyDays } from "@/components/itinerary/ReadOnlyDays";
import { TripCover } from "@/components/itinerary/TripCover";
import { SharedMap } from "./SharedMap";
import { Logo } from "@/components/Logo";

type Shared = { trip: TripRow; stops: TripStopRow[]; items: ItineraryItemRow[] } | null;

async function load(token: string): Promise<Shared> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shared_trip", { token });
  if (error || !data) return null;
  return data as Shared;
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const data = await load((await params).token);
  return { title: data ? data.trip.title || defaultTripTitle(data.trip, data.stops) : "Shared trip", robots: { index: false } };
}

/** Public, read-only view of a shared trip (no bookings, no budget). */
export default async function SharedTripPage({ params }: { params: Promise<{ token: string }> }) {
  const data = await load((await params).token);
  if (!data) notFound();
  const { trip, stops, items } = data;
  const title = trip.title || defaultTripTitle(trip, stops);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <p className="text-center text-sm text-muted">✈️ Someone shared their Bucketlist trip with you</p>
      <TripCover trip={trip} stops={stops}>
        <h1 className="font-display text-4xl font-semibold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)] sm:text-5xl">{title}</h1>
      </TripCover>
      {trip.summary && <p className="text-[15px] leading-relaxed text-ink/85">{trip.summary}</p>}
      <SharedMap items={items} stops={stops} currency={trip.currency} />
      <ReadOnlyDays trip={trip} items={items} stops={stops} />
      <div className="card flex flex-col items-center gap-3 p-6 text-center">
        <Logo />
        <p className="text-muted">Plan your own trip with places checked against this year&apos;s reviews.</p>
        <Link href="/signup" className="btn-cta px-6 py-3">Start my bucket list, free</Link>
      </div>
    </div>
  );
}
