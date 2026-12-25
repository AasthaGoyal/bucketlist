import type { Metadata } from "next";
import { HeroPhoto } from "@/components/HeroPhoto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { postPath, postsForCountry } from "@/lib/blog";
import { Suspense } from "react";
import type { Country, Highlight } from "@/lib/guide/destinations";
import { flag } from "@/lib/guide/search";
import { HERO_SIZES, inspoPhoto, inspoSrcSet } from "@/lib/inspiration";
import { bestLabel } from "@/lib/climate";
import { optionSummary, type LegOption } from "@/lib/transport";
import { CONTENT_UPDATED, SITE_URL, bestMonthsFor, guideCountry, planHref, timingSentence, usd } from "@/lib/guide/guide-page";
import { shareMetadata } from "@/lib/guide/share-card";
import { PinButton } from "@/components/guide/PinButton";
import { guideClimate } from "@/lib/guide/guide-climate";
import {
  itineraryDescription, itineraryFaqs, itineraryLengths, itineraryPath, itineraryTitle, parseItinerarySlug, planItinerary, routeSentence, similarTrips,
} from "@/lib/guide/itineraries";
import { ITINERARY_INTROS } from "@/lib/guide/itinerary-intros";
import { FOCUS_STOP, PAGE_OVERRIDES, STOP_NOTES, THINGS_TO_DO, pageKey, stopKey, type Source, type StopPhoto } from "@/lib/guide/itinerary-extras";
import { UTM, unsplashUrl } from "@/lib/unsplash";
import { cityArrival, cityBusy, cityBySlug, cityDescription, cityPath, cityTiers, cityTitle, citySlug, hasCityPages } from "@/lib/guide/cities";
import { cityClimate, cityPhoto, cityTours } from "@/lib/guide/city-extras";
import { localTip } from "@/lib/guide/local-tips";
import { areaOf, enabledPartnerIds, outHrefForUrl, pickPartner, pickPartners, welcomePickup, AFFILIATE_LINK_PROPS } from "@/lib/affiliates";
import { AffiliateDisclosure, AffiliateLink } from "@/components/affiliate/AffiliateLink";
import { MonthStrip, TIERS } from "@/components/guide/GuideParts";
import { dayPlanBySlug, dayPlanPath, type CityDayPlan } from "@/lib/guide/city-day-plans";
import { CityDayPlanPage } from "./CityDayPlanPage";
import { VideoSection } from "@/components/guide/VideoSection";
import { videoForPage } from "@/lib/guide/videos";

// Cached at Vercel's edge: built on the first visit after a deploy, then refreshed at most once a day. None are built
// during the deploy itself, so it doesn't call the photo, weather and tour APIs for every page at once.
export const revalidate = 86400;
export function generateStaticParams() {
  return [];
}

// Rendered per request like the country guides (the layout reads the sign-in cookie); weather, photos and tours are cached.

type Props = { params: Promise<{ country: string; slug: string }> };

type Resolved = { c: Country; kind: "itinerary"; days: number } | { c: Country; kind: "city"; h: Highlight } | { c: Country; kind: "dayplan"; p: CityDayPlan };

async function resolve(params: Props["params"]): Promise<Resolved | null> {
  const { country, slug } = await params;
  const c = guideCountry(country);
  if (!c) return null;
  const days = parseItinerarySlug(c, slug);
  if (days) return { c, kind: "itinerary", days };
  const p = dayPlanBySlug(c.id, slug);
  if (p) return { c, kind: "dayplan", p };
  const h = cityBySlug(c, slug);
  return h ? { c, kind: "city", h } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return {};
  const { c } = r;
  if (r.kind === "itinerary") {
    const plan = planItinerary(c, r.days);
    const title = itineraryTitle(c, r.days);
    const description = itineraryDescription(plan, await guideClimate(c));
    const url = itineraryPath(c, r.days);
    return { title: { absolute: title }, description, alternates: { canonical: url }, ...shareMetadata(url, title, description, CONTENT_UPDATED.itineraries) };
  }
  if (r.kind === "dayplan") {
    const { p } = r;
    const url = dayPlanPath(p);
    return { title: { absolute: p.title }, description: p.description, alternates: { canonical: url }, ...shareMetadata(url, p.title, p.description, p.updated) };
  }
  const { h } = r;
  const climate = await cityClimate(c, h);
  const title = cityTitle(c, h);
  const description = cityDescription(c, h, climate);
  const url = cityPath(c, h);
  return { title: { absolute: title }, description, alternates: { canonical: url }, ...shareMetadata(url, title, description, CONTENT_UPDATED.cities) };
}

export default async function GuideSubPage({ params }: Props) {
  const r = await resolve(params);
  if (!r) notFound();
  if (r.kind === "dayplan") return <CityDayPlanPage c={r.c} p={r.p} />;
  return r.kind === "itinerary" ? <ItineraryPage c={r.c} days={r.days} /> : <CityPage c={r.c} h={r.h} />;
}

function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

function Crumbs({ c, here }: { c: Country; here: string }) {
  return (
    <nav className="text-sm text-muted" aria-label="Breadcrumb">
      <Link href="/guides" className="hover:text-brand">Travel guides</Link> <span aria-hidden>›</span>{" "}
      <Link href={`/guides/${c.id}`} className="hover:text-brand">{c.name}</Link> <span aria-hidden>›</span> <span className="text-ink">{here}</span>
    </nav>
  );
}

const crumbLd = (c: Country, name: string, path: string) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Travel guides", item: `${SITE_URL}/guides` },
    { "@type": "ListItem", position: 2, name: c.name, item: `${SITE_URL}/guides/${c.id}` },
    { "@type": "ListItem", position: 3, name, item: `${SITE_URL}${path}` },
  ],
});

function placeLink(c: Country, h: Highlight) {
  return hasCityPages(c) ? (
    <Link href={cityPath(c, h)} className="underline decoration-brand/30 underline-offset-4 hover:decoration-brand">{h.name}</Link>
  ) : (
    h.name
  );
}

/** "(estimate)", or "(time checked 20 Dec 2026, source)" for a verified leg. */
function LegSource({ o }: { o: LegOption }) {
  if (!o.verified) return <span className="text-xs">(estimate)</span>;
  const date = new Date(`${o.verified.checked}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const links = o.verified.sources.filter((u) => u.startsWith("http"));
  const href = links[0] ?? (o.verified.sources[0]?.match(/https?:\/\/\S+/)?.[0] ?? null);
  return (
    <span className="text-xs">
      ({o.verified.priceChecked ? "time and fare" : "time"} checked {date}
      {href && (
        <>
          , <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">source</a>
        </>
      )}
      {!o.verified.priceChecked && "; price is an estimate"})
    </span>
  );
}

/** A stop's Unsplash photo: below the hero, so lazy-loaded, with fixed 16:9 dimensions and the usual credit. */
function StopPhotoFigure({ p }: { p: StopPhoto }) {
  return (
    <figure className="overflow-hidden rounded-xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={unsplashUrl(p.raw, 800, 75, "16:9")}
        srcSet={`${unsplashUrl(p.raw, 480, 75, "16:9")} 480w, ${unsplashUrl(p.raw, 800, 75, "16:9")} 800w, ${unsplashUrl(p.raw, 1200, 75, "16:9")} 1200w`}
        sizes="(min-width: 896px) 830px, 92vw"
        width={800}
        height={450}
        alt={p.alt}
        loading="lazy"
        decoding="async"
        className="aspect-video h-auto w-full object-cover"
      />
      <figcaption className="mt-1 text-right text-[11px] text-muted">
        <a href={`${p.authorUrl}?${UTM}`} target="_blank" rel="noopener noreferrer">Photo: {p.author}</a> /{" "}
        <a href={`https://unsplash.com/?${UTM}`} target="_blank" rel="noopener noreferrer">Unsplash</a>
      </figcaption>
    </figure>
  );
}

// ───────────────────────── itinerary ─────────────────────────

/** Places that read with "the" in a sentence ("ends in the Algarve"). */
const THE_PLACES = new Set(["Algarve", "Amalfi Coast", "Dolomites", "Cinque Terre"]);

async function ItineraryPage({ c, days }: { c: Country; days: number }) {
  const climate = await guideClimate(c);
  const plan = planItinerary(c, days);
  const best = bestMonthsFor(c, climate);
  const faqs = itineraryFaqs(plan, climate);
  const photo = inspoPhoto(c.id, 1280);
  const path = itineraryPath(c, days);
  const similar = similarTrips(c, days);

  const enabled = enabledPartnerIds();
  const area = areaOf(c.iso2);
  const hotel = pickPartner("hotel", area, enabled);
  const esim = pickPartner("esim", area, enabled, { country: c.name });
  const insurance = pickPartner("insurance", area, enabled);
  const tickets = pickPartner("transport", area, enabled);
  const stopCtx = (city: string) => ({ city, country: c.name });
  const firstStop = plan.stops[0]?.place.name;
  const pickup = firstStop ? pickPartner("transfers", area, enabled, stopCtx(firstStop)) : null;
  const cars = pickPartner("cars", area, enabled, { city: firstStop, country: c.name });
  const anyLinks =
    !!hotel || !!pickup || plan.stops.some((s) => pickPartners("tours", area, enabled, stopCtx(s.place.name)).length || pickPartner("passes", area, enabled, stopCtx(s.place.name)));

  const title = `${c.name} ${days}-day itinerary`;
  const override = PAGE_OVERRIDES[pageKey(c.id, days)];
  const noteFor = (s: (typeof plan.stops)[number]): { text: string; sources: Source[] } | undefined => {
    const own = override?.stopText?.[s.label ?? s.place.name];
    return own ? { text: own, sources: [] } : STOP_NOTES[stopKey(c.id, s.place.name)];
  };
  const focusName = FOCUS_STOP[pageKey(c.id, days)];
  const focus = focusName ? plan.stops.find((s) => s.place.name === focusName) : undefined;
  const todo = plan.stops.filter((s) => !s.returning).map((s) => ({ stop: s, list: THINGS_TO_DO[stopKey(c.id, s.place.name)] })).filter((x) => x.list);
  const sources: Source[] = [...(override?.sources ?? [])];
  for (const s of plan.stops) for (const src of noteFor(s)?.sources ?? []) if (!sources.some((x) => x.url === src.url)) sources.push(src);
  for (const { list } of todo) for (const src of list!.sources) if (!sources.some((x) => x.url === src.url)) sources.push(src);
  for (const f of override?.faqs ?? []) for (const src of f.sources) if (!sources.some((x) => x.url === src.url)) sources.push(src);
  const last = plan.stops.at(-1)?.place.name;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "TouristTrip",
      name: title,
      description: routeSentence(plan),
      url: `${SITE_URL}${path}`,
      touristType: ["Backpacker", "Comfortable", "Luxury"],
      itinerary: {
        "@type": "ItemList",
        numberOfItems: plan.stops.filter((s) => !s.returning).length,
        itemListElement: plan.stops.filter((s) => !s.returning).map((s, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "TouristDestination",
            name: `${s.label ?? s.place.name}, ${c.name}`,
            description: `Days ${s.firstDay}–${s.lastDay}: ${s.place.blurb}`,
            geo: { "@type": "GeoCoordinates", latitude: s.place.lat, longitude: s.place.lng },
            ...(hasCityPages(c) ? { url: `${SITE_URL}${cityPath(c, s.place)}` } : {}),
          },
        })),
      },
    },
    crumbLd(c, title, path),
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];

  return (
    <article className="mx-auto max-w-4xl space-y-10">
      <JsonLd data={jsonLd} />
      <Crumbs c={c} here={`${days}-day itinerary`} />

      <header className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
        {photo && (
          <div className="relative aspect-[2/1] sm:aspect-[21/9]">
            <HeroPhoto src={photo.url} guideId={c.id} alt={c.name} />
            <a href={photo.page} target="_blank" rel="noopener noreferrer" className="absolute bottom-2 right-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] text-white">{photo.credit}</a>
          </div>
        )}
        <div className="space-y-3 p-6 sm:p-8">
          <h1 className="font-display text-3xl font-bold leading-tight text-brand sm:text-5xl">{flag(c.iso2)} {override?.h1 ?? title}</h1>
          <p className="text-lg" data-audit="intro">{override?.intro ?? ITINERARY_INTROS[c.id]}</p>
          <p className="text-lg" data-audit="intro">{routeSentence(plan)}</p>
          <div className="flex flex-wrap gap-2 text-sm font-semibold">
            <span className="rounded-full bg-sun-tint px-3 py-1">🗓️ {days} days · {plan.stops.length} {plan.stops.length === 1 ? "stop" : "stops"}</span>
            <span className="rounded-full bg-leaf-tint px-3 py-1 text-sea">💵 From {usd(plan.totals[0])} per person</span>
            {best.length > 0 && <span className="rounded-full bg-surface-2 px-3 py-1 text-brand">☀️ Best {bestLabel(best)}</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={planHref(c)} className="btn-cta mt-2 inline-flex px-6 py-3">Customise this trip →</Link>
            <PinButton pagePath={path} description={itineraryDescription(plan, climate)} />
          </div>
        </div>
      </header>

      <VideoSection video={videoForPage(path)} />

      {focus && (
        <section aria-labelledby="focus" className="card space-y-2 p-5">
          <h2 id="focus" className="font-display text-2xl font-bold text-brand">
            {focus.place.name} in this itinerary
          </h2>
          <p className="text-lg">
            <b>{focus.firstDay === focus.lastDay ? `Day ${focus.firstDay}` : `Days ${focus.firstDay}–${focus.lastDay}`}</b> of this {days}-day trip are in {focus.place.name} (
            {focus.days} {focus.days === 1 ? "day" : "days"}): {focus.place.blurb}.
          </p>
          <p className="flex flex-wrap gap-x-5 gap-y-1 font-semibold">
            <a href={`#stop-${focus.firstDay}`} className="text-brand underline underline-offset-4">Jump to the {focus.place.name} days</a>
            {todo.some((t) => t.stop === focus) && (
              <a href={`#todo-${focus.firstDay}`} className="text-brand underline underline-offset-4">What to do in {focus.place.name}</a>
            )}
            {hasCityPages(c) && (
              <Link href={cityPath(c, focus.place)} className="text-brand underline underline-offset-4">{focus.place.name} guide: days, weather & costs</Link>
            )}
          </p>
        </section>
      )}

      <section aria-labelledby="days" className="space-y-4">
        <h2 id="days" className="font-display text-2xl font-bold text-brand sm:text-3xl">Day by day</h2>
        <ol className="space-y-3">
          {plan.stops.map((s) => {
            const [tours, more] = s.returning ? [] : pickPartners("tours", area, enabled, stopCtx(s.place.name));
            const pass = s.returning ? null : pickPartner("passes", area, enabled, stopCtx(s.place.name));
            const hotelHere = s.returning ? null : hotel;
            const pickupHere = s === plan.stops[0] ? pickup : null;
            const sleepsIn = s.stayAt?.name ?? s.place.name;
            return (
              <li key={s.firstDay} id={`stop-${s.firstDay}`} className="card scroll-mt-24 space-y-2 p-4">
                {s.arrival && (
                  <p className="text-sm text-muted" data-leg-min={s.arrival.durationMin}>
                    <b className="text-ink">Getting there:</b> {s.arrival.from} → {sleepsIn} · {s.arrival.title} · {optionSummary(s.arrival, usd)}{" "}
                    <LegSource o={s.arrival} />
                    {s.alternatives?.map((o) => (
                      <span key={o.id} className="block" data-leg-min={o.durationMin}>
                        Or: {o.title} · {optionSummary(o, usd)} <LegSource o={o} />
                      </span>
                    ))}
                    {tickets && (
                      <>
                        {" · "}
                        <AffiliateLink partner={tickets.id} ctx={{ from: s.arrival.from, to: sleepsIn, country: c.name }} page={path}>Book tickets</AffiliateLink>
                      </>
                    )}
                  </p>
                )}
                <p className="text-lg font-semibold">
                  {s.firstDay === s.lastDay ? `Day ${s.firstDay}` : `Days ${s.firstDay}–${s.lastDay}`} · 📍 {s.label ?? placeLink(c, s.place)}
                </p>
                {!s.returning && <p className="text-muted">{s.place.blurb}{s.stayAt ? `, from a base in ${s.stayAt.name}` : ""}</p>}
                {!s.returning && override?.photos?.[s.label ?? s.place.name] && <StopPhotoFigure p={override.photos[s.label ?? s.place.name]} />}
                {!s.returning && noteFor(s) && <p>{noteFor(s)!.text}</p>}
                {(hotelHere || tours || pass || pickupHere) && (
                  <p className="flex flex-wrap gap-x-5 gap-y-1">
                    {pickupHere && (
                      <AffiliateLink partner={pickupHere.id} ctx={stopCtx(s.place.name)} page={path}>
                        🚕 Airport pickup in {welcomePickup(stopCtx(s.place.name))?.city || s.place.name}
                      </AffiliateLink>
                    )}
                    {hotelHere && <AffiliateLink partner={hotelHere.id} ctx={{ city: sleepsIn, country: c.name }} page={path}>🏨 Where to stay in {sleepsIn}</AffiliateLink>}
                    {tours && <AffiliateLink partner={tours.id} ctx={{ city: s.place.name, country: c.name }} page={path}>🎟️ Find tours in {s.place.name}</AffiliateLink>}
                    {more && <AffiliateLink partner={more.id} ctx={stopCtx(s.place.name)} page={path}>or on {more.label}</AffiliateLink>}
                    {pass && <AffiliateLink partner={pass.id} ctx={stopCtx(s.place.name)} page={path}>🎫 {s.place.name} pass ({pass.label})</AffiliateLink>}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        {anyLinks && <AffiliateDisclosure />}
        <p className="text-xs text-muted">
          Travel times marked &quot;checked&quot; come from the linked timetable or official source; the rest, and most prices, are the planner&apos;s estimates. &quot;From&quot; means the fastest service. Flights show the time in the air and the time door to door, which adds 2h 30m for getting to the airport, check-in and bags; totals use door to door. Check timetables before you book.{" "}
          {plan.openJaw
            ? `This route starts in ${THE_PLACES.has(plan.openJaw.start) ? `the ${plan.openJaw.start}` : plan.openJaw.start} and ends in ${last && THE_PLACES.has(last) ? `the ${last}` : last}: fly into ${plan.openJaw.flyInto ?? plan.openJaw.start} and home from ${plan.openJaw.flyHomeFrom}, so you never have to travel back up the country.`
            : `Day 1 starts in ${plan.stops[0]?.place.name}, where most travellers arrive.`}
        </p>
      </section>

      {override?.goodToKnow && override.goodToKnow.length > 0 && (
        <section aria-labelledby="good-to-know" className="rounded-2xl bg-leaf-tint p-5 ring-1 ring-line">
          <h2 id="good-to-know" className="font-display text-2xl font-bold text-brand">💡 Good to know</h2>
          <ul className="mt-3 space-y-2">
            {override.goodToKnow.map((t) => (
              <li key={t.place}>
                <b>{t.place}:</b> {t.text}{" "}
                <span className="text-sm text-muted">
                  (
                  {t.sources.map((src, i) => (
                    <span key={src.url}>
                      {i > 0 && ", "}
                      <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{src.label}</a>
                    </span>
                  ))}
                  )
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {todo.map(({ stop, list }) => (
        <section key={stop.place.name} aria-labelledby={`todo-${stop.firstDay}`} className="space-y-3">
          <h2 id={`todo-${stop.firstDay}`} className="font-display text-2xl font-bold text-brand sm:text-3xl">{list!.heading}</h2>
          <p className="text-muted">
            For your {stop.days} {stop.days === 1 ? "day" : "days"} in {stop.place.name} ({stop.firstDay === stop.lastDay ? `day ${stop.firstDay}` : `days ${stop.firstDay}–${stop.lastDay}`}):
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {list!.items.map((it) => (
              <li key={it.name} className="card p-4">
                <p className="font-semibold">{it.name}</p>
                <p className="text-muted">{it.what}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section aria-labelledby="cost" className="space-y-4">
        <h2 id="cost" className="font-display text-2xl font-bold text-brand sm:text-3xl">How much this {days}-day trip costs</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {TIERS.map((t, i) => (
            <div key={t.name} className="card p-5">
              <p className="text-sm font-semibold text-muted"><span aria-hidden>{t.emoji}</span> {t.name}</p>
              <p className="mt-1 font-display text-3xl font-bold text-brand">{usd(plan.totals[i])}</p>
              <p className="mt-1 text-xs text-muted">{t.what}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted">
          Per person, in US dollars, for stays, food, local transport and activities, using each place&apos;s typical daily budget. Add about {usd(plan.travelUsd[0])}–
          {usd(plan.travelUsd[1])} for travel between places. Flights to {c.name} aren&apos;t included. Prices are higher in busy months.
        </p>
        {(esim || insurance || cars) && (
          <div className="rounded-2xl bg-sun-tint p-4 ring-1 ring-line">
            <p className="font-semibold text-brand">🧳 Before you go</p>
            <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5">
              {esim && <li><AffiliateLink partner={esim.id} ctx={{ country: c.name }} page={path}>📶 Get a {c.name} eSIM ({esim.label})</AffiliateLink></li>}
              {insurance && <li><AffiliateLink partner={insurance.id} ctx={{ country: c.name }} page={path}>🛟 Travel insurance ({insurance.label})</AffiliateLink></li>}
              {cars && <li><AffiliateLink partner={cars.id} ctx={{ city: firstStop, country: c.name }} page={path}>🚗 Car hire in {c.name} ({cars.label})</AffiliateLink></li>}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="when" className="space-y-4">
        <h2 id="when" className="font-display text-2xl font-bold text-brand sm:text-3xl">Best months for this route</h2>
        <p className="text-lg">{timingSentence(c, climate)}</p>
        <MonthStrip climate={climate} best={best} busy={c.busy} />
      </section>

      <section aria-labelledby="faq" className="space-y-3">
        <h2 id="faq" className="font-display text-2xl font-bold text-brand sm:text-3xl">Questions about this trip</h2>
        {faqs.map((f) => (
          <details key={f.q} className="card p-4" open>
            <summary className="cursor-pointer font-semibold">{f.q}</summary>
            <p className="mt-2 text-muted">{f.a}</p>
          </details>
        ))}
      </section>

      {sources.length > 0 && (
        <p className="text-xs text-muted">
          Sources for the notes and answers on this page:{" "}
          {sources.map((src, i) => (
            <span key={src.url}>
              {i > 0 && " · "}
              <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{src.label}</a>
            </span>
          ))}
        </p>
      )}

      <section className="rounded-3xl bg-sun-tint p-6 text-center sm:p-10">
        <h2 className="font-display text-2xl font-bold text-brand sm:text-3xl">Make it yours</h2>
        <p className="mx-auto mt-2 max-w-xl">Change the places and dates, then get a day-by-day plan where every café and sight is open and reviewed this year.</p>
        <Link href={planHref(c)} className="btn-cta mt-4 inline-flex px-6 py-3">Customise this trip →</Link>
      </section>

      <section aria-labelledby="similar" className="space-y-3">
        <h2 id="similar" className="font-display text-xl font-bold text-brand">Similar trips</h2>
        <ul className="flex flex-wrap gap-2">
          {similar.map((t) => (
            <li key={`${t.country.id}-${t.days}`}>
              <Link href={itineraryPath(t.country, t.days)} className="inline-flex rounded-full bg-surface px-4 py-2 text-sm font-semibold ring-1 ring-line hover:bg-surface-2">
                {flag(t.country.iso2)} {t.country.name} in {t.days} days
              </Link>
            </li>
          ))}
          <li>
            <Link href={`/guides/${c.id}`} className="inline-flex rounded-full bg-surface px-4 py-2 text-sm font-semibold ring-1 ring-line hover:bg-surface-2">
              📖 {c.name} travel guide
            </Link>
          </li>
          {/* the country's articles: blog posts otherwise had only two links in (weekly report, 24 Dec 2026) */}
          {postsForCountry(c.id).map((p) => (
            <li key={p.slug}>
              <Link href={postPath(p.slug)} className="inline-flex rounded-full bg-surface px-4 py-2 text-sm font-semibold ring-1 ring-line hover:bg-surface-2">
                ✍️ {p.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

// ───────────────────────── city / region ─────────────────────────

async function CityPage({ c, h }: { c: Country; h: Highlight }) {
  const [climate, photo] = await Promise.all([cityClimate(c, h), cityPhoto(c, h)]);
  const tiers = cityTiers(c, h);
  const busy = cityBusy(c, h);
  const best = climate?.best ?? [];
  const arrival = cityArrival(c, h);
  const path = cityPath(c, h);
  const slug = citySlug(h.name);
  const tip = localTip(c.id, slug);
  const inTrips = itineraryLengths(c).filter((d) => planItinerary(c, d).stops.some((s) => s.place.name === h.name));
  const others = c.highlights.filter((x) => x.name !== h.name);

  const enabled = enabledPartnerIds();
  const area = areaOf(c.iso2);
  const hotel = pickPartner("hotel", area, enabled);
  const hereCtx = { city: h.name, country: c.name };
  const [tours, moreTours] = pickPartners("tours", area, enabled, hereCtx);
  const pass = pickPartner("passes", area, enabled, hereCtx);
  const pickup = pickPartner("transfers", area, enabled, hereCtx);
  const cars = pickPartner("cars", area, enabled, hereCtx);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "TouristDestination",
      name: `${h.name}, ${c.name}`,
      description: h.blurb,
      url: `${SITE_URL}${path}`,
      geo: { "@type": "GeoCoordinates", latitude: h.lat, longitude: h.lng },
      containedInPlace: { "@type": "Country", name: c.name },
      ...(photo ? { image: photo.url } : {}),
    },
    crumbLd(c, h.name, path),
  ];

  return (
    <article className="mx-auto max-w-4xl space-y-10">
      <JsonLd data={jsonLd} />
      <Crumbs c={c} here={h.name} />

      <header className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
        {photo && (
          <div className="relative aspect-[2/1] sm:aspect-[21/9]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} srcSet={`${photo.small} 640w, ${photo.url} 1280w`} alt={`${h.name}, ${c.name}`} sizes={HERO_SIZES} fetchPriority="high" decoding="async" className="h-full w-full object-cover" />
            <a href={photo.page} target="_blank" rel="noopener noreferrer" className="absolute bottom-2 right-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] text-white">{photo.credit}</a>
          </div>
        )}
        <div className="space-y-3 p-6 sm:p-8">
          <h1 className="font-display text-3xl font-bold leading-tight text-brand sm:text-5xl">{flag(c.iso2)} {h.name}, {c.name}</h1>
          <p className="text-lg">{h.blurb}.</p>
          <div className="flex flex-wrap gap-2 text-sm font-semibold">
            <span className="rounded-full bg-sun-tint px-3 py-1">🗓️ {h.days} {h.days === 1 ? "day" : "days"}</span>
            <span className="rounded-full bg-leaf-tint px-3 py-1 text-sea">💵 From {usd(tiers[0])}/day</span>
            {best.length > 0 && <span className="rounded-full bg-surface-2 px-3 py-1 text-brand">☀️ Best {bestLabel(best)}</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={planHref(c)} className="btn-cta mt-2 inline-flex px-6 py-3">Plan a {c.name} trip →</Link>
            <PinButton pagePath={path} description={cityDescription(c, h, climate)} />
          </div>
        </div>
      </header>

      <VideoSection video={videoForPage(path)} />

      {tip?.photo && (
        <figure className="overflow-hidden rounded-3xl ring-1 ring-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={tip.photo} alt={tip.photoAlt ?? h.name} className="w-full object-cover" />
        </figure>
      )}
      {tip?.tip && (
        <section aria-labelledby="tip" className="card space-y-2 p-5">
          <h2 id="tip" className="font-display text-2xl font-bold text-brand">💛 Local tip</h2>
          <p className="text-lg">{tip.tip}</p>
        </section>
      )}

      <section aria-labelledby="howlong" className="space-y-3">
        <h2 id="howlong" className="font-display text-2xl font-bold text-brand sm:text-3xl">How many days in {h.name}?</h2>
        <p className="text-lg">
          Plan <b>{h.days} {h.days === 1 ? "day" : "days"}</b> in {h.name}.{" "}
          {inTrips.length > 0 ? (
            <>
              It&apos;s part of our{" "}
              {inTrips.map((d, i) => (
                <span key={d}>
                  {i > 0 && (i === inTrips.length - 1 ? " and " : ", ")}
                  <Link href={itineraryPath(c, d)} className="font-semibold text-brand underline underline-offset-4">{d}-day</Link>
                </span>
              ))}{" "}
              {c.name} {inTrips.length === 1 ? "itinerary" : "itineraries"}.
            </>
          ) : (
            <>Add it to a longer {c.name} trip with the planner.</>
          )}
        </p>
      </section>

      <section aria-labelledby="when" className="space-y-4">
        <h2 id="when" className="font-display text-2xl font-bold text-brand sm:text-3xl">Best time to visit {h.name}</h2>
        {best.length > 0 && <p className="text-lg">Best weather: {bestLabel(best)}.{busy.length ? ` Busiest: ${bestLabel(busy)}.` : ""}</p>}
        <MonthStrip climate={climate} best={best} busy={busy} />
        {climate && <p className="text-xs text-muted">Average daily high / low and monthly rain in {h.name}, from 10 years of weather records.</p>}
      </section>

      <section aria-labelledby="cost" className="space-y-4">
        <h2 id="cost" className="font-display text-2xl font-bold text-brand sm:text-3xl">How much does {h.name} cost per day?</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {TIERS.map((t, i) => (
            <div key={t.name} className="card p-5">
              <p className="text-sm font-semibold text-muted"><span aria-hidden>{t.emoji}</span> {t.name}</p>
              <p className="mt-1 font-display text-3xl font-bold text-brand">{usd(tiers[i])}<span className="text-base font-normal text-muted">/day</span></p>
              <p className="mt-1 text-xs text-muted">{t.what}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted">Approximate per-person averages in US dollars, covering stay, food, local transport and activities.</p>
      </section>

      <section aria-labelledby="getting" className="space-y-3">
        <h2 id="getting" className="font-display text-2xl font-bold text-brand sm:text-3xl">Getting to {h.name}</h2>
        {arrival ? (
          <>
            <p className="text-lg">From {placeLink(c, arrival.from)}:</p>
            <ul className="space-y-2">
              {arrival.options.map((o) => (
                <li key={o.id} className="card p-3">
                  <p className="font-semibold">{o.title}</p>
                  <p className="text-sm text-muted">{optionSummary(o, usd)} <LegSource o={o} /></p>
                  {o.links.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
                      {o.links.map((l) => (
                        <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-4">{l.label} ↗</a>
                      ))}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-lg">{h.name} is where most travellers arrive in {c.name}, so it&apos;s a natural first stop.</p>
        )}
      </section>

      <Suspense fallback={<p className="text-sm text-muted">Loading top-rated tours…</p>}>
        <TopTours c={c} h={h} path={path} />
      </Suspense>

      {(hotel || tours || pass || pickup || cars || tip?.stay) && (
        <section aria-labelledby="stay" className="space-y-3">
          <h2 id="stay" className="font-display text-2xl font-bold text-brand sm:text-3xl">Where to stay in {h.name}</h2>
          {tip?.stay && <p className="text-lg">{tip.stay}</p>}
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            {hotel && <AffiliateLink partner={hotel.id} ctx={{ city: h.name, country: c.name }} page={path}>🏨 Hotels in {h.name} ({hotel.label})</AffiliateLink>}
            {tours && <AffiliateLink partner={tours.id} ctx={{ city: h.name, country: c.name }} page={path}>🎟️ More tours in {h.name} ({tours.label})</AffiliateLink>}
            {moreTours && <AffiliateLink partner={moreTours.id} ctx={hereCtx} page={path}>🎟️ Tours on {moreTours.label}</AffiliateLink>}
            {pass && <AffiliateLink partner={pass.id} ctx={hereCtx} page={path}>🎫 {h.name} attraction pass ({pass.label})</AffiliateLink>}
            {pickup && <AffiliateLink partner={pickup.id} ctx={hereCtx} page={path}>🚕 Airport pickup in {welcomePickup(hereCtx)?.city || h.name} ({pickup.label})</AffiliateLink>}
            {cars && <AffiliateLink partner={cars.id} ctx={hereCtx} page={path}>🚗 Car hire near {h.name} ({cars.label})</AffiliateLink>}
          </p>
          {(hotel || tours || pass || pickup || cars) && <AffiliateDisclosure />}
        </section>
      )}

      <section aria-labelledby="more" className="space-y-3">
        <h2 id="more" className="font-display text-xl font-bold text-brand">More places in {c.name}</h2>
        <ul className="flex flex-wrap gap-2">
          {others.map((x) => (
            <li key={x.name}>
              <Link href={cityPath(c, x)} className="inline-flex rounded-full bg-surface px-4 py-2 text-sm font-semibold ring-1 ring-line hover:bg-surface-2">📍 {x.name}</Link>
            </li>
          ))}
          <li>
            <Link href={`/guides/${c.id}`} className="inline-flex rounded-full bg-surface px-4 py-2 text-sm font-semibold ring-1 ring-line hover:bg-surface-2">📖 {c.name} travel guide</Link>
          </li>
        </ul>
      </section>
    </article>
  );
}

/** Live from Viator (cached a day): only well-reviewed tours. Hidden when Viator is off or has nothing. */
async function TopTours({ c, h, path }: { c: Country; h: Highlight; path: string }) {
  const list = await cityTours(c, h);
  if (!list.length) return null;
  return (
    <section aria-labelledby="tours" className="space-y-3">
      <h2 id="tours" className="font-display text-2xl font-bold text-brand sm:text-3xl">Top-rated tours in {h.name}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((t) => (
          <li key={t.code} className="card flex gap-3 p-3">
            {t.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.image} alt="" className="h-20 w-24 shrink-0 rounded-xl object-cover" loading="lazy" />
            )}
            <div className="min-w-0">
              <p className="line-clamp-2 font-semibold">{t.title}</p>
              <p className="text-xs text-muted">
                ⭐ {t.rating.toFixed(1)} · {t.reviews.toLocaleString("en-US")} reviews{t.fromPrice != null ? ` · from ${usd(t.fromPrice)}` : ""}
              </p>
              <a href={outHrefForUrl("viator", t.url, path, { city: h.name, country: c.name })} {...AFFILIATE_LINK_PROPS} className="text-sm font-semibold text-brand underline underline-offset-4">
                See on Viator ↗
              </a>
            </div>
          </li>
        ))}
      </ul>
      <AffiliateDisclosure />
      <p className="text-xs text-muted">Ratings and prices come from Viator and can change.</p>
    </section>
  );
}
