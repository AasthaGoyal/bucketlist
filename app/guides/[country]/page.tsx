import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COUNTRIES } from "@/lib/guide/destinations";
import { flag } from "@/lib/guide/search";
import { INSPO, inspoPhoto } from "@/lib/inspiration";
import { MONTHS, bestLabel, monthKinds, type ClimateSummary } from "@/lib/climate";
import {
  SITE_URL, bestMonthsFor, climatePoint, guideFaqs, guideCountry, guideDescription, guideTitle, planHref, regionOf, relatedCountries,
  scenicRoutesIn, suggestedRoute, timingSentence, usd,
} from "@/lib/guide/guide-page";
import { guideClimate } from "@/lib/guide/guide-climate";

// Rendered per request (the site layout reads the sign-in cookie, so this page can't be statically cached).
// It stays fast: the weather is cached for 30 days per country in guideClimate().

type Props = { params: Promise<{ country: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = guideCountry((await params).country);
  if (!c) return {};
  const climate = await guideClimate(c);
  const photo = inspoPhoto(c.id, 1280);
  const title = guideTitle(c);
  const description = guideDescription(c, climate);
  const url = `/guides/${c.id}`;
  return {
    title: { absolute: `${title} | Bucketlist` },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "article", siteName: "Bucketlist", images: photo ? [{ url: photo.url, width: 1280, alt: `${c.name}` }] : [] },
    twitter: { card: "summary_large_image", title, description, images: photo ? [photo.url] : [] },
  };
}

const TIERS = [
  { name: "Backpacker", emoji: "🎒", what: "hostels, street food, public transport" },
  { name: "Comfortable", emoji: "🧳", what: "3★ hotels, sit-down meals, a few paid sights" },
  { name: "Luxury", emoji: "💎", what: "boutique hotels, fine dining, private tours" },
];

function MonthStrip({ climate, best, busy }: { climate: ClimateSummary | null; best: number[]; busy: number[] }) {
  const kinds = climate ? monthKinds(climate) : null;
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
      {MONTHS.map((m, i) => {
        const n = climate?.normals[i];
        const isBest = best.includes(i);
        const isValue = kinds?.[i].weather === "shoulder";
        const isBusy = busy.includes(i);
        return (
          <div
            key={m}
            className={`rounded-xl p-2 text-center ring-1 ${isBest ? "bg-leaf-tint ring-leaf/40" : isValue ? "bg-sun-tint ring-sun/50" : "bg-surface ring-line"}`}
          >
            <p className="text-sm font-bold">{m}</p>
            {n && (
              <>
                <p className="text-xs text-ink">{Math.round(n.high)}° / {Math.round(n.low)}°</p>
                <p className="text-[11px] text-muted">💧 {Math.round(n.rainMm)} mm</p>
              </>
            )}
            <p className="mt-1 text-[11px] font-semibold">
              {isBest ? <span className="text-sea">Best</span> : isValue ? <span className="text-ink">Value</span> : null}
              {isBusy && <span className="block text-pin-ink">Busy</span>}
            </p>
          </div>
        );
      })}
    </div>
  );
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

  return (
    <article className="mx-auto max-w-4xl space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link href="/guides" className="hover:text-brand">Travel guides</Link> <span aria-hidden>›</span> {regionOf(c)} <span aria-hidden>›</span>{" "}
        <span className="text-ink">{c.name}</span>
      </nav>

      <header className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
        {photo && (
          <div className="relative aspect-[16/9] sm:aspect-[21/9]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt={inspo ? `${inspo.spot}, ${c.name}` : c.name} className="h-full w-full object-cover" />
            <a href={photo.page} target="_blank" rel="noopener noreferrer" className="absolute bottom-2 right-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] text-white">
              {photo.credit}
            </a>
          </div>
        )}
        <div className="space-y-3 p-6 sm:p-8">
          <h1 className="font-display text-3xl font-bold leading-tight text-brand sm:text-5xl">
            <span aria-hidden>{flag(c.iso2)}</span> {c.name} travel guide
          </h1>
          {inspo && <p className="text-lg text-muted">{inspo.hook}.</p>}
          <div className="flex flex-wrap gap-2 text-sm font-semibold">
            <span className="rounded-full bg-sun-tint px-3 py-1">🗓️ Ideal {c.days.ideal} days</span>
            <span className="rounded-full bg-leaf-tint px-3 py-1 text-sea">💵 From {usd(c.dailyUsd[0])}/day</span>
            {best.length > 0 && <span className="rounded-full bg-surface-2 px-3 py-1 text-brand">☀️ Best {bestLabel(best)}</span>}
          </div>
          <Link href={planHref(c)} className="btn-cta mt-2 inline-flex px-6 py-3">Plan this trip →</Link>
        </div>
      </header>

      <section aria-labelledby="when" className="space-y-4">
        <h2 id="when" className="font-display text-2xl font-bold text-brand sm:text-3xl">Best time to visit {c.name}</h2>
        <p className="text-lg">{timingSentence(c, climate)}</p>
        <MonthStrip climate={climate} best={best} busy={c.busy} />
        <p className="text-xs text-muted">
          {climate
            ? `Average daily high / low and monthly rain in ${point.name}, from 10 years of weather records. `
            : ""}
          <b className="text-sea">Best</b> = most comfortable weather · <b>Value</b> = good weather, fewer crowds and lower prices · <b className="text-pin-ink">Busy</b> = peak season, book ahead.
        </p>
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
        </ol>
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
      </section>

      <section aria-labelledby="places" className="space-y-4">
        <h2 id="places" className="font-display text-2xl font-bold text-brand sm:text-3xl">Top places to visit in {c.name}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {c.highlights.map((h) => (
            <li key={h.name} className="card p-4">
              <p className="font-semibold">📍 {h.name}</p>
              <p className="text-sm text-muted">{h.blurb}</p>
              <p className="mt-1 text-xs text-muted">Suggested: {h.days} {h.days === 1 ? "day" : "days"}</p>
            </li>
          ))}
        </ul>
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
              </li>
            ))}
          </ul>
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

      <section className="rounded-3xl bg-sun-tint p-6 text-center sm:p-10">
        <h2 className="font-display text-2xl font-bold text-brand sm:text-3xl">Plan your {c.name} trip in minutes</h2>
        <p className="mx-auto mt-2 max-w-xl text-ink">
          Pick your dates and style, and Bucketlist builds a day-by-day itinerary around how you travel. Every place checked: open, rated 4.0★+ and reviewed
          this year.
        </p>
        <Link href={planHref(c)} className="btn-cta mt-5 inline-flex px-8 py-3.5 text-base">Plan this trip →</Link>
        <p className="mt-2 text-xs text-muted">Free · no sign-up needed to start</p>
      </section>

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
