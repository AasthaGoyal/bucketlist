import type { TripRow, TripStopRow } from "@/lib/schemas";
import { stopStartDays } from "@/lib/itinerary";
import { areaOf, isBookableLeg, pickPartner, stopDates } from "@/lib/affiliates";
import { AffiliateDisclosure, AffiliateLink } from "@/components/affiliate/AffiliateLink";

const PAGE = "/trips/itinerary"; // logged instead of the trip's own id

/**
 * "Book your trip": per stop, where to stay (with the trip's dates) and tours; per travel day, tickets.
 * Renders nothing unless at least one partner is switched on (`enabled` comes from the server).
 */
export function BookYourTrip({ trip, stops, enabled }: { trip: TripRow; stops: TripStopRow[]; enabled: string[] }) {
  if (!enabled.length) return null;

  // older trips have no stops: treat the whole trip as one stop
  const placed = stops.length
    ? stopStartDays(stops)
    : [{ stop: { id: "trip", place_name: trip.destination, country_name: null, country_code: null, days: trip.days, arrival: null } as unknown as TripStopRow, start: 0, end: trip.days - 1 }];

  const rows = placed
    .map(({ stop, start }) => {
      const area = areaOf(stop.country_code);
      const city = stop.place_name;
      const country = stop.country_name ?? undefined;
      const { checkIn, checkOut } = stopDates(trip.start_date, start, stop.days);
      const hotel = pickPartner("hotel", area, enabled);
      const tours = pickPartner("tours", area, enabled, { city, country });
      const leg = stop.arrival && isBookableLeg(stop.arrival.option.kind) ? stop.arrival : null;
      const tickets = leg ? pickPartner("transport", area, enabled) : null;
      return { stop, city, country, checkIn, checkOut, hotel, tours, leg, tickets };
    })
    .filter((r) => r.hotel || r.tours || r.tickets);
  if (!rows.length) return null;

  return (
    <section aria-labelledby="book" className="card space-y-3 p-5">
      <h2 id="book" className="font-display text-2xl font-semibold text-brand">🧳 Book your trip</h2>
      <ul className="space-y-3">
        {rows.map(({ stop, city, country, checkIn, checkOut, hotel, tours, leg, tickets }) => (
          <li key={stop.id} className="space-y-1.5 rounded-2xl bg-surface-2/60 p-3">
            {leg && tickets && (
              <AffiliateLink partner={tickets.id} ctx={{ from: leg.from, to: leg.to, country }} page={PAGE}>
                {leg.option.emoji} Book {leg.from} → {leg.to} tickets ({tickets.label})
              </AffiliateLink>
            )}
            <p className="font-semibold">
              {stop.flag ? `${stop.flag} ` : "📍 "}{city}
              <span className="font-normal text-muted"> · {stop.days} {stop.days === 1 ? "day" : "days"}</span>
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5">
              {hotel && (
                <AffiliateLink partner={hotel.id} ctx={{ city, country, checkIn, checkOut }} page={PAGE}>
                  🏨 Where to stay in {city}
                </AffiliateLink>
              )}
              {tours && (
                <AffiliateLink partner={tours.id} ctx={{ city, country }} page={PAGE}>
                  🎟️ Book tours in {city}
                </AffiliateLink>
              )}
            </div>
          </li>
        ))}
      </ul>
      <AffiliateDisclosure />
    </section>
  );
}
