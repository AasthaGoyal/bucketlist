import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import type { BookingRow, ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { LOCALE, defaultTripTitle, fmtMoney } from "@/lib/itinerary";
import { ReadOnlyDays } from "@/components/itinerary/ReadOnlyDays";
import { Logo } from "@/components/Logo";
import { PrintBar } from "./PrintBar";

export const metadata = { title: "Trip PDF" };

/** Printer/PDF-friendly version of a trip, including bookings and confirmation numbers (owner only). */
export default async function PrintTripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getUser();
  const { data: trip } = await supabase.from("trips").select("*").eq("id", id).single<TripRow>();
  if (!trip) notFound();
  const [{ data: items }, { data: bookings }, { data: stops }] = await Promise.all([
    supabase.from("itinerary_items").select("*").eq("trip_id", id).order("day_index").order("sort_order"),
    supabase.from("bookings").select("*").eq("trip_id", id).order("start_at"),
    supabase.from("trip_stops").select("*").eq("trip_id", id).order("position"),
  ]);
  const st = (stops ?? []) as TripStopRow[];
  const title = trip.title || defaultTripTitle(trip, st);
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(LOCALE, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "");

  return (
    <div className="mx-auto max-w-3xl space-y-6 print:max-w-none">
      <PrintBar tripId={id} />
      <header className="flex items-start justify-between gap-4 border-b-4 border-brand pb-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-brand">{st.map((s) => s.flag).filter(Boolean).join(" ")} {title}</h1>
          {st.length > 1 && <p className="mt-1 text-muted">{st.map((s) => s.place_name).join(" → ")}</p>}
          <p className="mt-1 text-sm">
            {trip.start_date ? `📅 ${new Date(`${trip.start_date}T00:00:00Z`).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} · ` : ""}
            {trip.days} days{Number(trip.budget) > 0 ? ` · 💰 ${fmtMoney(Number(trip.budget), trip.currency)} budget` : ""}
          </p>
        </div>
        <Logo size="sm" />
      </header>

      {(bookings ?? []).length > 0 && (
        <section className="break-inside-avoid rounded-[20px] border border-line bg-white p-5">
          <h2 className="font-display text-2xl font-semibold text-brand">🎫 Flights & stays</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {((bookings ?? []) as BookingRow[]).map((b) => (
              <li key={b.id}>
                <b>{b.type === "flight" ? `✈️ ${b.origin ?? "?"} → ${b.destination ?? "?"}` : `🏨 ${b.provider ?? "Hotel"}`}</b>
                {b.type === "flight" && b.provider ? ` · ${b.provider}` : ""} · {fmt(b.start_at)}
                {b.end_at ? ` → ${fmt(b.end_at)}` : ""}
                {b.confirmation_no ? <> · Ref <b>{b.confirmation_no}</b></> : null}
                {b.address ? <span className="text-muted"> · {b.address}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {trip.summary && <p className="text-[15px] leading-relaxed">{trip.summary}</p>}
      <ReadOnlyDays trip={trip} items={(items ?? []) as ItineraryItemRow[]} stops={st} />
      <p className="text-center text-xs text-muted">Made with Bucketlist · every suggested place checked against live reviews</p>
    </div>
  );
}
