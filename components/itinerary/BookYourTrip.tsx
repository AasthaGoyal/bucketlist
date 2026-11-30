import type { TripRow, TripStopRow } from "@/lib/schemas";
import { stopStartDays } from "@/lib/itinerary";
import { areaOf, isBookableLeg, pickPartner, pickPartners, stopDates, welcomePickup } from "@/lib/affiliates";
import { AffiliateDisclosure, AffiliateLink } from "@/components/affiliate/AffiliateLink";

const PAGE = "/trips/itinerary"; // logged instead of the trip's own id

/**
 * "Book your trip": flights there (from the traveller's home country), then per stop where to stay (with the
 * trip's dates), tours (plus a second tour site where both have the city), attraction passes, and an airport
 * pickup at the first stop; per travel day, tickets. Renders nothing unless a partner has something to offer.
 */
export function BookYourTrip({ trip, stops, enabled, homeCountry = null }: { trip: TripRow; stops: TripStopRow[]; enabled: string[]; homeCountry?: string | null }) {
  if (!enabled.length) return null;

  // older trips have no stops: treat the whole trip as one stop
  const placed = stops.length
    ? stopStartDays(stops)
    : [{ stop: { id: "trip", place_name: trip.destination, country_name: null, country_code: null, days: trip.days, arrival: null } as unknown as TripStopRow, start: 0, end: trip.days - 1 }];

  const first = placed[0]?.stop;
  const flightCtx = { from: homeCountry, to: first?.country_name ?? null, checkIn: trip.start_date };
  const flights = first ? pickPartner("flights", areaOf(first.country_code), enabled, flightCtx) : null;

  const rows = placed
    .map(({ stop, start }, i) => {
      const area = areaOf(stop.country_code);
      const city = stop.place_name;
      const country = stop.country_name ?? undefined;
      const ctx = { city, country };
      const { checkIn, checkOut } = stopDates(trip.start_date, start, stop.days);
      const hotel = pickPartner("hotel", area, enabled);
      const [tours, moreTours] = pickPartners("tours", area, enabled, ctx);
      const pass = pickPartner("passes", area, enabled, ctx);
      const pickup = i === 0 ? pickPartner("transfers", area, enabled, ctx) : null;
      const leg = stop.arrival && isBookableLeg(stop.arrival.option.kind) ? stop.arrival : null;
      const tickets = leg ? pickPartner("transport", area, enabled) : null;
      return { stop, city, country, checkIn, checkOut, hotel, tours, moreTours, pass, pickup, leg, tickets };
    })
    .filter((r) => r.hotel || r.tours || r.pass || r.pickup || r.tickets);
  if (!rows.length && !flights) return null;

  return (
    <section aria-labelledby="book" className="card space-y-3 p-5">
      <h2 id="book" className="font-display text-2xl font-semibold text-brand">🧳 Book your trip</h2>
      {flights && first && (
        <p>
          <AffiliateLink partner={flights.id} ctx={flightCtx} page={PAGE}>
            ✈️ Flights from {homeCountry} to {first.country_name} ({flights.label})
          </AffiliateLink>
        </p>
      )}
      <ul className="space-y-3">
        {rows.map(({ stop, city, country, checkIn, checkOut, hotel, tours, moreTours, pass, pickup, leg, tickets }) => (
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
              {pickup && (
                <AffiliateLink partner={pickup.id} ctx={{ city, country }} page={PAGE}>
                  🚕 Airport pickup in {welcomePickup({ city, country })?.city || city}
                </AffiliateLink>
              )}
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
              {moreTours && (
                <AffiliateLink partner={moreTours.id} ctx={{ city, country }} page={PAGE}>
                  🎟️ More on {moreTours.label}
                </AffiliateLink>
              )}
              {pass && (
                <AffiliateLink partner={pass.id} ctx={{ city, country }} page={PAGE}>
                  🎫 {city} attraction pass ({pass.label})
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
