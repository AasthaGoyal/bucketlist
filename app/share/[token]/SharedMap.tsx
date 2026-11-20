"use client";
import dynamic from "next/dynamic";
import type { ItineraryItemRow, TripStopRow } from "@/lib/schemas";

const TripMap = dynamic(() => import("@/components/itinerary/TripMap").then((m) => m.TripMap), {
  ssr: false,
  loading: () => <div className="h-[360px] animate-pulse rounded-[28px] bg-surface-2" />,
});

export function SharedMap({ items, stops, currency }: { items: ItineraryItemRow[]; stops: TripStopRow[]; currency: string }) {
  return (
    <div className="h-[360px] sm:h-[420px]">
      <TripMap items={items} stops={stops} day={null} currency={currency} />
    </div>
  );
}
