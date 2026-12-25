import type { Metadata } from "next";
import { HeroPhoto } from "@/components/HeroPhoto";
import Link from "next/link";
import { postsForCountry } from "@/lib/blog";
import { PostCard } from "@/components/blog/BlogList";
import { notFound } from "next/navigation";
import { COUNTRIES } from "@/lib/guide/destinations";
import { flag } from "@/lib/guide/search";
import { INSPO, inspoPhoto, inspoSrcSet } from "@/lib/inspiration";
import { MONTHS, bestLabel } from "@/lib/climate";
import {
  SITE_URL, guideHeadingName, guideUpdated, bestMonthsFor, climatePoint, guideFaqs, guideCountry, guideDescription, guideTitle, planHref, regionOf, relatedCountries,
  scenicRoutesIn, seasonSummaries, spareDays, suggestedRoute, timingSentence, usd,
} from "@/lib/guide/guide-page";
import { guideClimate } from "@/lib/guide/guide-climate";
import { MonthStrip, TIERS } from "@/components/guide/GuideParts";
import { PinButton } from "@/components/guide/PinButton";
import { StickyPlanBar } from "@/components/guide/StickyPlanBar";
import { shareMetadata } from "@/lib/guide/share-card";
import { itineraryLengths, itineraryPath } from "@/lib/guide/itineraries";
import { dayPlanPath, dayPlansFor } from "@/lib/guide/city-day-plans";
import { VideoSection } from "@/components/guide/VideoSection";
import { videosForCountry } from "@/lib/guide/videos";
import { cityPath, hasCityPages } from "@/lib/guide/cities";
import { areaOf, enabledPartnerIds, pickPartner, pickPartners, welcomePickup } from "@/lib/affiliates";
import { AffiliateDisclosure, AffiliateLink } from "@/components/affiliate/AffiliateLink";

// Cached at Vercel's edge: built on the first visit after a deploy, then refreshed at most once a day. None are built
// during the deploy itself, so it doesn't call the photo, weather and tour APIs for every page at once.
export const revalidate = 86400;
export function generateStaticParams() {
  return [];
}

// Rendered per request (the site layout reads the sign-in cookie, so this page can't be statically cached).
// It stays fast: the weather is cached for 30 days per country in guideClimate().

type Props = { params: Promise<{ country: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = guideCountry((await params).country);
  if (!c) return {};
  const climate = await guideClimate(c);
  const title = guideTitle(c);
  const description = guideDescription(c, climate);
  const url = `/guides/${c.id}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    ...shareMetadata(url, title, description, guideUpdated(c.id)),
  };
}

export default async function GuidePage({ params }: Props) {
  const c = guideCountry((await params).country);
  if (!c) notFound();

  const climate = await guideClimate(c);
  const best = bestMonthsFor(c, climate);
  const photo = inspoPhoto(c.id, 1280);
  const inspo = INSPO[c.id];
  const route = suggestedRoute(c);
  const trains = scenicRoutesIn(c);
  const related = relatedCountries(c);
  const articles = postsForCountry(c.id, 3);
  const notes = Object.entries(c.notes ?? {}).sort(([a], [b]) => Number(a) - Number(b));
  const point = climatePoint(c);
  const faqs = guideFaqs(c, climate);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "TravelDestination",
      name: c.name,
      description: guideDescription(c, climate),
      url: `${SITE_URL}/guides/${c.id}`,
      image: photo?.url,
      geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lng },
      includesAttraction: c.highlights.map((h) => ({ "@type": "TouristAttraction", name: h.name, description: h.blurb })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Travel guides", item: `${SITE_URL}/guides` },
        { "@type": "ListItem", position: 2, name: c.name, item: `${SITE_URL}/guides/${c.id}` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  // partner links: each only renders when its affiliate template is set (see lib/affiliates.ts)
  const page = `/guides/${c.id}`;
  const enabled = enabledPartnerIds();
  const area = areaOf(c.iso2);
  const hotel = pickPartner("hotel", area, enabled);
  // tours are picked per place: some partners (Tiqets) only have pages for certain cities
  const toursFor = (city: string) => pickPartners("tours", area, enabled, { city, country: c.name });
  const passFor = (city: string) => pickPartner("passes", area, enabled, { city, country: c.name });
  const anyTours = c.highlights.some((h) => toursFor(h.name).length || passFor(h.name));
  const tickets = pickPartner("transport", area, enabled);
  const esim = pickPartner("esim", area, enabled, { country: c.name });
  const insurance = pickPartner("insurance", area, enabled);
  // arriving: airport pickup where most travellers land (the gateway, else the first top place)
  const arrival = c.gateway ?? c.highlights[0]?.name;
  const pickup = arrival ? pickPartner("transfers", area, enabled, { city: arrival, country: c.name }) : null;
  const pickupCity = arrival ? welcomePickup({ city: arrival, country: c.name })?.city || arrival : "";
  const cars = pickPartner("cars", area, enabled, { city: arrival, country: c.name });
  // the disclosure goes once, under the first section that shows a partner link (sections in page order)
  const firstTour = route[0] ? toursFor(route[0].name)[0] : undefined;
  const firstLinks = hotel || firstTour ? "days" : esim || insurance || pickup || cars ? "cost" : anyTours ? "places" : tickets && trains.length ? "trains" : null;

  return (
    <article className="mx-auto max-w-4xl space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link href="/guides" className="hover:text-brand">Travel guides</Link> <span aria-hidden>›</span> {regionOf(c)} <span aria-hidden>›</span>{" "}
        <span className="text-ink">{c.name}</span>
      </nav>

      <header className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
        {photo && (
          <div className="relative aspect-[2/1] sm:aspect-[21/9]">
            <HeroPhoto src={photo.url} guideId={c.id} alt={inspo ? `${inspo.spot}, ${c.name}` : c.name} />
            <a href={photo.page} target="_blank" rel="noopener noreferrer" className="absolute bottom-2 right-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] text-white">
              {photo.credit}
            </a>
          </div>
        )}
        <div className="space-y-3 p-6 sm:p-8">
          <h1 className="font-display text-3xl font-bold leading-tight text-brand sm:text-5xl">
            <span aria-hidden>{flag(c.iso2)}</span> {guideHeadingName(c)} travel guide
          </h1>
          {inspo && <p className="text-lg text-muted">{inspo.hook}.</p>}
          <div className="flex flex-wrap gap-2 text-sm font-semibold">
            <span className="rounded-full bg-sun-tint px-3 py-1">🗓️ Ideal {c.days.ideal} days</span>
            <span className="rounded-full bg-leaf-tint px-3 py-1 text-sea">💵 From {usd(c.dailyUsd[0])}/day</span>
            {best.length > 0 && <span className="rounded-full bg-surface-2 px-3 py-1 text-brand">☀️ Best {bestLabel(best)}</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link id="hero-plan" href={planHref(c)} className="btn-cta mt-2 inline-flex px-6 py-3">Plan this trip →</Link>
            <PinButton pagePath={`/guides/${c.id}`} description={guideDescription(c, climate)} />
          </div>
        </div>
      </header>

      <section aria-labelledby="days" className="space-y-4">
        <h2 id="days" className="font-display text-2xl font-bold text-brand sm:text-3xl">How many days do you need in {c.name}?</h2>
        <p className="text-lg">
          Plan <b>{c.days.ideal} days</b> for a relaxed first trip. {c.days.min} days covers the highlights in a rush, and with {c.days.max} days you can
          slow down and add more places.
        </p>
        <ol className="flex flex-wrap items-center gap-2">
          {route.map((r, i) => (
            <li key={r.name} className="flex items-center gap-2">
              <span className="rounded-full bg-surface px-3 py-1.5 text-sm font-semibold ring-1 ring-line">
                📍 {r.name} <span className="font-normal text-muted">· {r.days} {r.days === 1 ? "day" : "days"}</span>
              </span>
              {i < route.length - 1 && <span aria-hidden className="text-muted">→</span>}
            </li>
          ))}
          {spareDays(c) > 0 && (
            <li className="rounded-full bg-sun-tint px-3 py-1.5 text-sm font-semibold ring-1 ring-sun/50">
              + {spareDays(c)} spare {spareDays(c) === 1 ? "day" : "days"} <span className="font-normal text-muted">to slow down or add more places</span>
            </li>
          )}
        </ol>
        {firstTour && (
          <p>
            <AffiliateLink partner={firstTour.id} ctx={{ city: route[0].name, country: c.name }} page={page}>🎟️ Find tours in {route[0].name}</AffiliateLink>
          </p>
        )}
        {hotel && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
            {route.map((r) => (
              <li key={r.name}>
                <AffiliateLink partner={hotel.id} ctx={{ city: r.name, country: c.name }} page={page}>🏨 Where to stay in {r.name}</AffiliateLink>
              </li>
            ))}
          </ul>
        )}
        {(itineraryLengths(c).length > 0 || dayPlansFor(c.id).length > 0) && (
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-muted">Ready-made routes:</span>
            {itineraryLengths(c).map((d) => (
              <Link key={d} href={itineraryPath(c, d)} className="inline-flex rounded-full bg-sun-tint px-3 py-1 text-sm font-semibold text-brand ring-1 ring-sun/50 hover:brightness-105">
                🗺️ {c.name} in {d} days
              </Link>
            ))}
            {dayPlansFor(c.id).map((p) => (
              <Link key={dayPlanPath(p)} href={dayPlanPath(p)} className="inline-flex rounded-full bg-sun-tint px-3 py-1 text-sm font-semibold text-brand ring-1 ring-sun/50 hover:brightness-105">
                🗺️ {p.city} in {p.days} days
              </Link>
            ))}
          </p>
        )}
        {firstLinks === "days" && <AffiliateDisclosure />}
      </section>

      {videosForCountry(c.id).map((v) => (
        <div key={v.id} className="space-y-2">
          <VideoSection video={v} heading={`Watch ${v.label}`} />
          <Link href={v.page} className="text-sm font-semibold text-brand underline underline-offset-4">Read the full day-by-day plan →</Link>
        </div>
      ))}

      <section aria-labelledby="when" className="space-y-4">
        <h2 id="when" className="font-display text-2xl font-bold text-brand sm:text-3xl">Best time to visit {c.name}</h2>
        <p className="text-lg">{timingSentence(c, climate)}</p>
        {climate && climate.normals.length === 12 && (
          <>
            <h3 className="font-display text-xl font-bold text-brand">{c.name} season by season (in {point.name})</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {seasonSummaries(climate.normals, point.lat, best, c.busy).map((s) => (
                <li key={s.label} className="card p-4">
                  <p className="font-semibold">
                    {s.name ? `${s.name} (${s.label})` : s.label}
                    {s.best && <span className="ml-2 rounded-full bg-leaf-tint px-2 py-0.5 text-xs text-sea">best weather</span>}
                    {s.busy && <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-pin-ink">busiest</span>}
                  </p>
                  <p className="text-muted">
                    Average highs of {s.high}°C and lows of {s.low}°C, with rain on about {s.rainyDays} {s.rainyDays === 1 ? "day" : "days"} a month.
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
        <input type="checkbox" id="all-months" className="peer sr-only" />
        <label htmlFor="all-months" className="inline-flex cursor-pointer rounded-full bg-surface px-4 py-2 text-sm font-semibold text-brand ring-1 ring-line peer-checked:hidden peer-focus-visible:ring-2 peer-focus-visible:ring-brand sm:hidden">
          See every month ▾
        </label>
        <div className="hidden space-y-4 peer-checked:block sm:block">
        <MonthStrip climate={climate} best={best} busy={c.busy} />
        <p className="text-xs text-muted">
          {climate
            ? `Average daily high / low and monthly rain in ${point.name}, from 10 years of weather records. `
            : ""}
          <b className="text-sea">Best</b> = most comfortable weather · <b>Value</b> = good weather, fewer crowds and lower prices · <b className="text-pin-ink">Busy</b> = peak season, book ahead.
        </p>
        </div>
        {notes.length > 0 && (
          <ul className="space-y-1.5">
            {notes.map(([m, text]) => (
              <li key={m} className="rounded-xl bg-surface px-4 py-2 text-sm ring-1 ring-line">
                <b>{MONTHS[Number(m)]}:</b> {text}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="cost" className="space-y-4">
        <h2 id="cost" className="font-display text-2xl font-bold text-brand sm:text-3xl">How much does {c.name} cost per day?</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {TIERS.map((t, i) => (
            <div key={t.name} className="card p-5">
              <p className="text-sm font-semibold text-muted"><span aria-hidden>{t.emoji}</span> {t.name}</p>
              <p className="mt-1 font-display text-3xl font-bold text-brand">{usd(c.dailyUsd[i])}<span className="text-base font-normal text-muted">/day</span></p>
              <p className="mt-1 text-xs text-muted">{t.what}</p>
              <p className="mt-3 text-sm">{c.days.ideal} days ≈ <b>{usd(c.dailyUsd[i] * c.days.ideal)}</b></p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted">
          Approximate per-person averages in US dollars, covering stay, food, local transport and activities. Flights to {c.name} aren&apos;t included. Prices
          are higher in busy months.
        </p>
        {(esim || insurance || pickup || cars) && (
          <div className="rounded-2xl bg-sun-tint p-4 ring-1 ring-line">
            <p className="font-semibold text-brand">🧳 Before you go</p>
            <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5">
              {esim && (
                <li><AffiliateLink partner={esim.id} ctx={{ country: c.name }} page={page}>📶 Get a {c.name} eSIM ({esim.label})</AffiliateLink></li>
              )}
              {insurance && (
                <li><AffiliateLink partner={insurance.id} ctx={{ country: c.name }} page={page}>🛟 Travel insurance ({insurance.label})</AffiliateLink></li>
              )}
              {pickup && (
                <li><AffiliateLink partner={pickup.id} ctx={{ city: arrival, country: c.name }} page={page}>🚕 Airport pickup in {pickupCity} ({pickup.label})</AffiliateLink></li>
              )}
              {cars && (
                <li><AffiliateLink partner={cars.id} ctx={{ city: arrival, country: c.name }} page={page}>🚗 Car hire in {c.name} ({cars.label})</AffiliateLink></li>
              )}
            </ul>
          </div>
        )}
        {firstLinks === "cost" && <AffiliateDisclosure />}
      </section>

      <section aria-labelledby="places" className="space-y-4">
        <h2 id="places" className="font-display text-2xl font-bold text-brand sm:text-3xl">Top places to visit in {c.name}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {c.highlights.map((h) => (
            <li key={h.name} className="card p-4">
              <p className="font-semibold">
                📍{" "}
                {hasCityPages(c) ? (
                  <Link href={cityPath(c, h)} className="underline decoration-brand/30 underline-offset-4 hover:decoration-brand">{h.name}</Link>
                ) : (
                  h.name
                )}
              </p>
              <p className="text-sm text-muted">{h.blurb}</p>
              <p className="mt-1 text-xs text-muted">Suggested: {h.days} {h.days === 1 ? "day" : "days"}</p>
              {(() => {
                const [tours, more] = toursFor(h.name);
                const pass = passFor(h.name);
                return tours || pass ? (
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                    {tours && <AffiliateLink partner={tours.id} ctx={{ city: h.name, country: c.name }} page={page}>🎟️ Find tours in {h.name}</AffiliateLink>}
                    {more && <AffiliateLink partner={more.id} ctx={{ city: h.name, country: c.name }} page={page}>or on {more.label}</AffiliateLink>}
                    {pass && <AffiliateLink partner={pass.id} ctx={{ city: h.name, country: c.name }} page={page}>🎫 {pass.label} pass</AffiliateLink>}
                  </p>
                ) : null;
              })()}
            </li>
          ))}
        </ul>
        {firstLinks === "places" && <AffiliateDisclosure />}
      </section>

      {trains.length > 0 && (
        <section aria-labelledby="trains" className="space-y-4">
          <h2 id="trains" className="font-display text-2xl font-bold text-brand sm:text-3xl">Scenic journeys</h2>
          <ul className="space-y-3">
            {trains.map((r) => (
              <li key={r.id} className="card p-4">
                <p className="font-semibold">{r.emoji} {r.name}</p>
                <p className="text-sm text-muted">{r.why}</p>
                <p className="mt-1 text-xs text-muted">
                  About {Math.round(r.durationMin / 60)} h · {usd(r.costUsd[0])}–{usd(r.costUsd[1])} · seats {r.reservation === "none" ? "no booking needed" : `booking ${r.reservation}`}
                </p>
                {tickets && (
                  <p className="mt-2">
                    <AffiliateLink
                      partner={tickets.id}
                      ctx={{ from: r.stations[0]?.name, to: r.stations.at(-1)?.name, country: c.name, query: r.name }}
                      page={page}
                    >
                      🚆 Book tickets ({tickets.label})
                    </AffiliateLink>
                  </p>
                )}
              </li>
            ))}
          </ul>
          {firstLinks === "trains" && <AffiliateDisclosure />}
        </section>
      )}

      <section aria-labelledby="faq" className="space-y-3">
        <h2 id="faq" className="font-display text-2xl font-bold text-brand sm:text-3xl">{c.name} travel FAQ</h2>
        <div className="space-y-2">
          {faqs.map((f) => (
            <details key={f.q} className="group rounded-2xl bg-surface px-5 py-3 ring-1 ring-line open:ring-brand/30">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">
                <span className="mr-2 inline-block transition group-open:rotate-90" aria-hidden>›</span>
                {f.q}
              </summary>
              <p className="mt-2 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {articles.length > 0 && (
        <section aria-labelledby="articles" className="space-y-3">
          <h2 id="articles" className="font-display text-2xl font-bold text-brand sm:text-3xl">Related articles</h2>
          <ul className="grid gap-4 sm:grid-cols-3">{articles.map((p) => <PostCard key={p.slug} p={p} />)}</ul>
        </section>
      )}

      <section className="rounded-3xl bg-sun-tint p-6 text-center sm:p-10">
        <h2 className="font-display text-2xl font-bold text-brand sm:text-3xl">Plan your {c.name} trip in minutes</h2>
        <p className="mx-auto mt-2 max-w-xl text-ink">
          Pick your dates and style, and Bucketlist builds a day-by-day itinerary around how you travel. Every place checked: open, rated 4.0★+ and reviewed
          this year.
        </p>
        <Link href={planHref(c)} className="btn-cta mt-5 inline-flex px-8 py-3.5 text-base">Plan this trip →</Link>
        <p className="mt-2 text-xs text-muted">Free · no sign-up needed to start</p>
      </section>

      <StickyPlanBar href={planHref(c)} watch="hero-plan" />

      <section aria-labelledby="related" className="space-y-3">
        <h2 id="related" className="font-display text-xl font-bold text-brand">Nearby guides</h2>
        <ul className="flex flex-wrap gap-2">
          {related.map((r) => (
            <li key={r.id}>
              <Link href={`/guides/${r.id}`} className="inline-flex rounded-full bg-surface px-4 py-2 text-sm font-semibold ring-1 ring-line hover:ring-brand">
                {flag(r.iso2)} {r.name}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/guides" className="inline-flex rounded-full px-4 py-2 text-sm font-semibold text-brand">All {COUNTRIES.length} guides →</Link>
          </li>
        </ul>
      </section>
    </article>
  );
}
