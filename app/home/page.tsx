import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import type { TripRow, TripStopRow } from "@/lib/schemas";
import { LOCALE, defaultTripTitle, tripPhase } from "@/lib/itinerary";
import { COUNTRIES } from "@/lib/guide/destinations";
import { INSPO, inspoPhoto, inspoSrcSet, monthName, perfectIn, quoteFor, slidePhoneSrcSet, whyItFits } from "@/lib/inspiration";
import { bestLabel } from "@/lib/climate";
import { flag } from "@/lib/guide/search";
import { photoFor } from "@/lib/photos";
import { SkyHero } from "@/components/SkyHero";
import { LogoArt } from "@/components/Logo";
import { DreamSlideshow, type Slide } from "@/components/home/DreamSlideshow";
import { TripCountdown, type CountdownData } from "@/components/home/TripCountdown";
import { PerfectNextMonth, type MonthCard } from "@/components/home/PerfectNextMonth";
import { SurpriseMe } from "@/components/home/SurpriseMe";
import { Passport } from "@/components/home/Passport";
import { Postcard } from "@/components/postcard/Postcard";

export const metadata = { title: "Home" };

/** Popular places that make great default slides. */
const DEFAULT_SLIDES = ["switzerland", "japan", "greece", "peru", "norway", "italy", "new-zealand", "morocco"];

type StopLite = Pick<TripStopRow, "place_name" | "country_name" | "flag" | "position"> & { trip_id: string };

export default async function HomePage({ searchParams }: { searchParams: Promise<{ rated?: string }> }) {
  const { rated } = await searchParams;
  const { supabase, user } = await getUser();
  const uid = user!.id;
  const [{ data: profile }, { data: tripData }, { data: stopData }, { data: bucket }, { data: itemData }] = await Promise.all([
    supabase.from("profiles").select("name, traveler_types, budget_style").eq("user_id", uid).maybeSingle(),
    supabase.from("trips").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
    supabase.from("trip_stops").select("trip_id, place_name, country_name, flag, position"),
    supabase.from("bucket_list_items").select("country_code, country_name, status, place_name").eq("user_id", uid),
    supabase.from("itinerary_items").select("trip_id, place_id"),
  ]);
  if (!profile) {
    // Self-heal: a signed-in user must always have a profile row (e.g. if rows were deleted by hand). This used to
    // run in the root layout on every page; /home is where every sign-in lands.
    const meta = user!.user_metadata ?? {};
    const name = (meta.name as string | undefined) || user!.email?.split("@")[0] || null;
    await supabase
      .from("profiles")
      .upsert({ user_id: uid, name, home_country: (meta.home_country as string | undefined) ?? null }, { onConflict: "user_id", ignoreDuplicates: true });
  }
  const prefs = { traveler_types: (profile?.traveler_types as string[] | null) ?? [], budget_style: (profile?.budget_style as string | null) ?? "mid" };
  const trips = (tripData ?? []) as TripRow[];
  const stopsByTrip = group((stopData ?? []) as StopLite[]);
  const checkedByTrip = new Map<string, number>();
  for (const i of (itemData ?? []) as { trip_id: string; place_id: string | null }[]) {
    if (i.place_id) checkedByTrip.set(i.trip_id, (checkedByTrip.get(i.trip_id) ?? 0) + 1);
  }

  const countries = (bucket ?? []).filter((b) => !b.place_name);
  const visited = countries.filter((c) => c.status === "visited");
  const wanted = countries.filter((c) => c.status === "want");
  const visitedCodes = visited.map((v) => v.country_code);
  const wantedCodes = wanted.map((w) => w.country_code);
  const nextMonth = (new Date().getMonth() + 1) % 12;

  // ── slideshow: bucket list first, then perfect-next-month picks, then popular places ──
  const byCode = new Map(COUNTRIES.map((c) => [c.code, c]));
  const slideIds: string[] = [];
  for (const w of wanted) {
    const c = byCode.get(w.country_code);
    if (c && INSPO[c.id]?.img) slideIds.push(c.id);
  }
  for (const p of perfectIn(nextMonth, prefs, { skipCodes: visitedCodes, limit: 8 })) slideIds.push(p.id);
  slideIds.push(...DEFAULT_SLIDES);
  const slides: Slide[] = [...new Set(slideIds)].slice(0, 8).map((id, k) => slideFor(id, k));

  // ── perfect next month ──
  const monthCards: MonthCard[] = perfectIn(nextMonth, prefs, { skipCodes: visitedCodes, limit: 6 }).map((p) => ({
    id: p.id,
    code: p.country.code,
    name: p.country.name,
    flag: p.flag,
    spot: p.inspo.spot,
    img: inspoPhoto(p.id, 960)?.url ?? null,
    srcSet: inspoSrcSet(p.id, { card: "4:3" }),
    kind: p.kind,
    bestLabel: p.bestLabel,
    days: p.days,
    dailyUsd: p.dailyUsd,
    why: whyItFits(p),
  }));

  // ── next trip countdown ──
  const upcoming = trips
    .filter((t) => t.saved_at && t.start_date && tripPhase(t.start_date, t.days) !== "past")
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""));
  const next = upcoming[0] ?? null;
  const countdown = next ? await countdownFor(next, stopsByTrip.get(next.id) ?? [], checkedByTrip.get(next.id) ?? 0, supabase) : null;
  const shownTrips = (next ? [next, ...trips.filter((t) => t.id !== next.id)] : trips).slice(0, 3);

  const firstName = (profile?.name ?? "").split(" ")[0];
  // a finished trip that hasn't been reviewed yet
  const toReview = trips.find((t) => t.saved_at && t.start_date && tripPhase(t.start_date, t.days) === "past" && !t.rated_at) ?? null;

  return (
    <div className="space-y-14">
      <SkyHero className="pb-12 pt-8 sm:pb-16 sm:pt-10">
        <div className="grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
          <div className="text-center md:text-left">
            <p className="text-sm font-bold uppercase tracking-wider text-brand">{greeting()}</p>
            <h1 className="mt-1 font-display text-5xl font-semibold leading-[1.05] text-brand sm:text-6xl">
              {firstName ? <>Hi {firstName},<br />where to next?</> : <>Where to next?</>}
            </h1>
            <p className="mx-auto mt-3 max-w-md text-lg font-medium text-brand md:mx-0">
              {wanted.length
                ? `${wanted.length} dream${wanted.length === 1 ? "" : "s"} on your list. Let's make one happen.`
                : "Start a list of places you dream about. We'll help you get there."}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start">
              <Link href="/explore" className="btn-cta px-7 py-3 text-base">✨ Plan a new trip</Link>
              <Link href="/map" className="btn border border-brand/20 bg-white/80 px-6 py-3 text-base text-brand hover:bg-white">🗺️ My Dream map</Link>
            </div>
          </div>
          <div className="mx-auto -my-4 w-64 sm:w-72 md:w-full md:max-w-[380px]">
            <LogoArt priority />
          </div>
        </div>
      </SkyHero>

      {rated === "1" && (
        <p className="rounded-[20px] bg-leaf-tint px-5 py-3 font-semibold text-sea">🎉 Thanks! Review saved, and your passport has new stamps.</p>
      )}

      {toReview && (
        <section className="card flex flex-wrap items-center justify-between gap-4 border-sun p-5">
          <div className="flex items-center gap-4">
            <span className="text-4xl" aria-hidden>📸</span>
            <div>
              <p className="font-display text-2xl font-semibold text-brand">Welcome back! How was {toReview.title || defaultTripTitle(toReview, stopsByTrip.get(toReview.id) ?? [])}?</p>
              <p className="text-sm text-muted">Rate the places in a minute: we&apos;ll stamp your passport and learn what you love.</p>
            </div>
          </div>
          <Link href={`/trips/${toReview.id}/review`} className="btn-primary px-6">⭐ Rate my trip</Link>
        </section>
      )}

      <DreamSlideshow slides={slides} onList={wantedCodes} />

      {countdown && <TripCountdown t={countdown} />}

      <PerfectNextMonth month={monthName(nextMonth)} cards={monthCards} onList={wantedCodes} />

      <SurpriseMe prefs={prefs} skipCodes={visitedCodes} onList={wantedCodes} />

      <Passport visited={visited} wanted={wanted} />

      <section>
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h2 className="font-display text-3xl font-semibold text-brand">🧳 Your trips</h2>
          <Link href="/trips" className="text-sm font-semibold text-brand underline underline-offset-4">See all</Link>
        </div>
        {shownTrips.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shownTrips.map((t) => {
              const stops = [...(stopsByTrip.get(t.id) ?? [])].sort((a, b) => a.position - b.position);
              const guide = COUNTRIES.find((c) => c.name === stops[0]?.country_name);
              return (
                <Link key={t.id} href={`/trips/${t.id}`} className="block">
                  <Postcard img={guide ? inspoPhoto(guide.id, 960)?.url ?? null : null} srcSet={guide ? inspoSrcSet(guide.id, { card: "4:3" }) : undefined} alt="" caption={t.title || defaultTripTitle(t, stops)} stamp={flags(stops) || t.cover_emoji}>
                    <p className="text-sm text-muted">
                      {t.days} days{t.saved_at ? "" : " · draft"}
                      {checkedByTrip.get(t.id) ? ` · ✅ ${checkedByTrip.get(t.id)} places checked` : ""}
                    </p>
                  </Postcard>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="card p-8 text-center">
            <div className="text-4xl" aria-hidden>🧳</div>
            <p className="mt-2 font-display text-2xl font-semibold text-brand">Your first trip starts here</p>
            <p className="mx-auto mt-1 max-w-md text-muted">
              Pick a few places in Explore and we&apos;ll show when to go, what it costs and build a plan with places that are open and loved right now.
            </p>
            <Link href="/explore" className="btn-primary mt-5">Open Explore</Link>
          </div>
        )}
      </section>
    </div>
  );
}

function slideFor(id: string, k: number): Slide {
  const c = COUNTRIES.find((x) => x.id === id)!;
  const i = INSPO[id];
  const photo = inspoPhoto(id, 1280)!;
  return {
    id,
    spot: i.spot,
    country: c.name,
    code: c.code,
    flag: flag(c.iso2),
    img: photo.url,
    srcSet: inspoSrcSet(id),
    phoneSrcSet: slidePhoneSrcSet(id),
    credit: photo.credit,
    page: photo.page,
    best: bestLabel(i.best),
    hook: i.hook,
    quote: quoteFor(k + new Date().getDate()),
    planHref: `/explore?add=${id}`,
  };
}

async function countdownFor(
  t: TripRow,
  stops: StopLite[],
  checked: number,
  supabase: Awaited<ReturnType<typeof getUser>>["supabase"],
): Promise<CountdownData> {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  const first = sorted[0];
  // the bookings check and the cover photo don't depend on each other: fetch them together
  const [{ data: bookings }, live] = await Promise.all([
    supabase.from("bookings").select("type").eq("trip_id", t.id),
    first ? photoFor(first.place_name, first.country_name) : Promise.resolve(null),
  ]);
  const has = (type: string) => (bookings ?? []).some((b) => b.type === type);
  const guide = COUNTRIES.find((c) => c.name === first?.country_name);
  const img = live?.url ?? (guide ? inspoPhoto(guide.id)?.url ?? null : null);
  const today = new Date();
  const daysAway = t.start_date
    ? Math.round((new Date(`${t.start_date}T00:00:00Z`).getTime() - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86_400_000)
    : null;
  return {
    id: t.id,
    title: t.title || defaultTripTitle(t, sorted),
    flags: flags(sorted),
    route: sorted.length > 1 ? sorted.map((s) => s.place_name).join(" → ") : "",
    daysAway,
    happening: tripPhase(t.start_date, t.days) === "in-progress",
    dateLabel: t.start_date
      ? `${new Date(`${t.start_date}T00:00:00Z`).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })} · ${t.days} days`
      : null,
    img,
    checks: [
      { done: true, label: "Trip saved" },
      { done: checked > 0, label: checked ? `${checked} places checked` : "Build your itinerary" },
      { done: has("flight"), label: has("flight") ? "Flights added" : "Add your flights" },
      { done: has("hotel"), label: has("hotel") ? "Hotel added" : "Add your hotel" },
    ],
  };
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning ☀️" : h < 18 ? "Good afternoon 🌤️" : "Good evening 🌙";
}

function flags(stops?: { flag: string | null }[]) {
  return [...new Set((stops ?? []).map((s) => s.flag).filter(Boolean))].slice(0, 4).join(" ");
}

function group<T extends { trip_id: string }>(rows: T[]) {
  const m = new Map<string, T[]>();
  for (const r of rows) m.set(r.trip_id, [...(m.get(r.trip_id) ?? []), r]);
  return m;
}
