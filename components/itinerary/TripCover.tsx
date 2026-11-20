"use client";
import { COUNTRIES } from "@/lib/guide/destinations";
import { inspoPhoto } from "@/lib/inspiration";
import { LOCALE, tripPhase } from "@/lib/itinerary";
import type { TripRow, TripStopRow } from "@/lib/schemas";
import { usePhoto } from "@/components/usePhoto";

/** Wide photo cover for a trip: first stop's photo, flags, title (children), dates and a countdown. */
export function TripCover({ trip, stops, children }: { trip: TripRow; stops: TripStopRow[]; children: React.ReactNode }) {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  const first = sorted[0];
  const guide = COUNTRIES.find((c) => c.name === first?.country_name);
  const live = usePhoto({ title: first?.place_name ?? trip.destination ?? null, width: 1280 });
  const img = live ?? (guide ? inspoPhoto(guide.id, 1280)?.url ?? null : null);
  const flags = [...new Set(sorted.map((s) => s.flag).filter(Boolean))].join(" ");

  const phase = tripPhase(trip.start_date, trip.days);
  const now = new Date();
  const daysAway = trip.start_date
    ? Math.round((new Date(`${trip.start_date}T00:00:00Z`).getTime() - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000)
    : null;

  return (
    <section className="relative overflow-hidden rounded-[28px] shadow-[0_12px_32px_rgba(11,58,126,0.2)]">
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" aria-hidden />
      ) : (
        <div className="sky-hero absolute inset-0" aria-hidden />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#06213f]/90 via-[#06213f]/35 to-transparent" aria-hidden />
      <div className="relative flex min-h-[240px] flex-col justify-end gap-2 p-6 sm:min-h-[300px] sm:p-8">
        <p className="text-3xl" aria-hidden>{flags || trip.cover_emoji}</p>
        {children}
        {sorted.length > 1 && <p className="truncate text-sm font-medium text-white/90">{sorted.map((s) => s.place_name).join(" → ")}</p>}
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          {trip.start_date && (
            <span className="rounded-full bg-white/90 px-3 py-1 text-brand">
              📅 {new Date(`${trip.start_date}T00:00:00Z`).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
            </span>
          )}
          <span className="rounded-full bg-white/90 px-3 py-1 text-brand">🗓️ {trip.days} day{trip.days > 1 ? "s" : ""}</span>
          {phase === "in-progress" ? (
            <span className="rounded-full bg-leaf px-3 py-1 text-[#06213f]">🌍 Happening now</span>
          ) : daysAway != null && daysAway > 0 ? (
            <span className="rounded-full bg-sun px-3 py-1 text-on-sun">⏳ in {daysAway} day{daysAway === 1 ? "" : "s"}</span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
