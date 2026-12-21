import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import type { TripRow, TripStopRow } from "@/lib/schemas";
import { LOCALE, defaultTripTitle, fmtMoney, tripPhase } from "@/lib/itinerary";
import { DeleteDraftButton } from "./DeleteDraftButton";
import { COUNTRIES } from "@/lib/guide/destinations";
import { inspoPhoto } from "@/lib/inspiration";
import { SkyHero } from "@/components/SkyHero";
import { Postcard } from "@/components/postcard/Postcard";

export const metadata = { title: "Trips" };

const PHASE = {
  upcoming: { label: "✈️ Upcoming", cls: "bg-sun text-on-sun" },
  "in-progress": { label: "🌍 Happening now", cls: "bg-leaf text-[#06213f]" },
  past: { label: "📸 Memories", cls: "bg-white text-muted" },
} as const;

/** Photo for a trip: the first stop's country photo. */
function tripPhoto(stops: { country_name: string | null }[]) {
  for (const s of stops) {
    const g = COUNTRIES.find((c) => c.name === s.country_name);
    if (g) return inspoPhoto(g.id, 960)?.url ?? null;
  }
  return null;
}

export default async function TripsPage() {
  const { supabase, user } = await getUser();
  const [{ data: tripData }, { data: stopData }] = await Promise.all([
    supabase.from("trips").select("*").eq("user_id", user!.id).order("created_at", { ascending: false }),
    supabase.from("trip_stops").select("trip_id, place_name, country_name, flag, position"),
  ]);
  const trips = (tripData ?? []) as TripRow[];
  const stopsByTrip = new Map<string, Pick<TripStopRow, "place_name" | "country_name" | "flag" | "position">[]>();
  for (const s of (stopData ?? []) as (Pick<TripStopRow, "place_name" | "country_name" | "flag" | "position"> & { trip_id: string })[]) {
    stopsByTrip.set(s.trip_id, [...(stopsByTrip.get(s.trip_id) ?? []), s]);
  }
  const saved = trips
    .filter((t) => t.saved_at)
    .sort((a, b) => (a.start_date ?? "9999").localeCompare(b.start_date ?? "9999"));
  const drafts = trips.filter((t) => !t.saved_at);

  return (
    <div className="space-y-12">
      <SkyHero className="pb-10 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-5xl font-semibold text-brand">Your trips 🧳</h1>
            <p className="mt-2 text-lg font-medium text-brand">
              {saved.length ? `${saved.length} saved trip${saved.length === 1 ? "" : "s"}. Come back to them any time.` : "Saved plans you can come back to any time."}
            </p>
          </div>
          <Link href="/explore" className="btn-cta px-6 py-3 text-base">✨ Plan a new trip</Link>
        </div>
      </SkyHero>

      {saved.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="text-5xl">🗺️</div>
          <p className="mt-3 font-display text-2xl font-semibold text-brand">No saved trips yet</p>
          <p className="mt-1 text-muted">
            {drafts.length ? "Open a draft below and tap “💾 Save trip” when you're happy with it." : "Explore a few places and build your first itinerary."}
          </p>
          {!drafts.length && <Link href="/explore" className="btn-primary mt-5">Plan my first trip</Link>}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {saved.map((t, k) => {
            const stops = [...(stopsByTrip.get(t.id) ?? [])].sort((a, b) => a.position - b.position);
            const flags = [...new Set(stops.map((s) => s.flag).filter(Boolean))].join(" ");
            const phase = tripPhase(t.start_date, t.days);
            return (
              <Link key={t.id} href={`/trips/${t.id}`} className={k % 2 ? "block md:rotate-[0.6deg]" : "block md:-rotate-[0.6deg]"}>
                <Postcard img={tripPhoto(stops)} alt="" caption={t.title || defaultTripTitle(t, stops)} stamp={flags || t.cover_emoji} className="h-full">
                  {phase && <span className={`mt-1 self-start rounded-full px-2.5 py-0.5 text-xs font-bold shadow-sm ${PHASE[phase].cls}`}>{PHASE[phase].label}</span>}
                  {stops.length > 1 && <p className="mt-2 truncate text-sm text-muted">{stops.map((s) => s.place_name).join(" → ")}</p>}
                  <p className="mt-auto pt-3 text-sm text-muted">
                    {t.start_date ? "📅 " + new Date(`${t.start_date}T00:00:00Z`).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) + " · " : ""}
                    {t.days} day{t.days > 1 ? "s" : ""}{Number(t.budget) > 0 ? ` · ${fmtMoney(Number(t.budget), t.currency)}` : ""}
                  </p>
                </Postcard>
              </Link>
            );
          })}
        </div>
      )}

      {drafts.length > 0 && (
        <section>
          <h2 className="font-display text-3xl font-semibold text-brand">📝 Drafts</h2>
          <p className="text-sm text-muted">Trips you started but haven&apos;t saved yet.</p>
          <ul className="card mt-4 divide-y divide-line overflow-hidden">
            {drafts.map((t) => {
              const stops = [...(stopsByTrip.get(t.id) ?? [])].sort((a, b) => a.position - b.position);
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-2xl">{t.cover_emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{t.title || defaultTripTitle(t, stops)}</p>
                    <p className="text-xs text-muted">
                      {t.days} day{t.days > 1 ? "s" : ""} · started {t.created_at ? new Date(t.created_at).toLocaleDateString(LOCALE, { day: "numeric", month: "short" }) : "recently"}
                      {t.status === "error" && <span className="font-semibold text-pin-ink"> · ⚠️ needs a retry</span>}
                    </p>
                  </div>
                  <Link href={`/trips/${t.id}`} className="btn-primary px-4 py-1.5">Continue →</Link>
                  <DeleteDraftButton tripId={t.id} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
