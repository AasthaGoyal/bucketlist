import Link from "next/link";
import { HeroPhoto } from "@/components/HeroPhoto";
import type { Country } from "@/lib/guide/destinations";
import { flag } from "@/lib/guide/search";
import { inspoPhoto } from "@/lib/inspiration";
import { SITE_URL, usd } from "@/lib/guide/guide-page";
import { dayPlanPath, type CityDayPlan } from "@/lib/guide/city-day-plans";
import { PinButton } from "@/components/guide/PinButton";
import { areaOf, enabledPartnerIds, partnerById, pickPartner } from "@/lib/affiliates";
import { AffiliateDisclosure, AffiliateLink } from "@/components/affiliate/AffiliateLink";
import { TIERS } from "@/components/guide/GuideParts";
import { VideoSection } from "@/components/guide/VideoSection";
import { videoForPage } from "@/lib/guide/videos";

/**
 * "Customise this trip" opens the planner with this city already added (guests can plan without signing up).
 * The planner has no "days" parameter: it starts with the city's usual stay from destinations.ts.
 */
const cityPlanHref = (p: CityDayPlan) => `/explore?add=${encodeURIComponent(`${p.countryId}/${p.city.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`)}`;

export function CityDayPlanPage({ c, p }: { c: Country; p: CityDayPlan }) {
  const path = dayPlanPath(p);
  const photo = inspoPhoto(c.id, 1280);
  const place = c.highlights.find((h) => h.name === p.city);
  const daily = place?.dailyUsd ?? c.dailyUsd;
  const totals = daily.map((d) => d * p.days);

  const enabled = enabledPartnerIds();
  const area = areaOf(c.iso2);
  const hotel = pickPartner("hotel", area, enabled);
  const tours = pickPartner("tours", area, enabled, { city: p.city, country: c.name });
  const esim = pickPartner("esim", area, enabled, { country: c.name });
  const insurance = pickPartner("insurance", area, enabled, { country: c.name });
  const ctx = { city: p.city, country: c.name };
  // the plan's own partner links (e.g. the user's Klook / Airalo short links) win over the generic search templates
  const ownTours = p.links?.tours && partnerById(p.links.tours.partner) ? p.links.tours : null;
  const ownEsim = p.links?.esim && partnerById(p.links.esim.partner) ? p.links.esim : null;
  const cta = p.ctaLabel ?? "Customise this trip";

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "TouristTrip",
      name: p.h1,
      description: p.routeSentence,
      url: `${SITE_URL}${path}`,
      itinerary: {
        "@type": "ItemList",
        numberOfItems: p.plan.length,
        itemListElement: p.plan.map((d, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: { "@type": "TouristDestination", name: `Day ${i + 1}: ${d.title}`, description: d.stops.map((s) => s.name).join(", ") },
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Travel guides", item: `${SITE_URL}/guides` },
        { "@type": "ListItem", position: 2, name: c.name, item: `${SITE_URL}/guides/${c.id}` },
        { "@type": "ListItem", position: 3, name: `${p.city} in ${p.days} days`, item: `${SITE_URL}${path}` },
      ],
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: p.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];

  return (
    <article className="mx-auto max-w-4xl space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link href="/guides" className="hover:text-brand">Travel guides</Link> <span aria-hidden>›</span>{" "}
        <Link href={`/guides/${c.id}`} className="hover:text-brand">{c.name}</Link> <span aria-hidden>›</span>{" "}
        <span className="text-ink">{p.city} in {p.days} days</span>
      </nav>

      <header className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
        {photo && (
          <div className="relative aspect-[2/1] sm:aspect-[21/9]">
            <HeroPhoto src={photo.url} guideId={c.id} alt={p.city} />
            <a href={photo.page} target="_blank" rel="noopener noreferrer" className="absolute bottom-2 right-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] text-white">{photo.credit}</a>
          </div>
        )}
        <div className="space-y-3 p-6 sm:p-8">
          <h1 className="font-display text-3xl font-bold leading-tight text-brand sm:text-5xl">{flag(c.iso2)} {p.h1}</h1>
          <p className="text-lg" data-audit="intro">{p.intro}</p>
          <div className="flex flex-wrap gap-2 text-sm font-semibold">
            <span className="rounded-full bg-sun-tint px-3 py-1">🗓️ {p.days} days · 1 city · no backtracking</span>
            <span className="rounded-full bg-leaf-tint px-3 py-1 text-sea">💵 From {usd(totals[0])} per person</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={cityPlanHref(p)} rel="nofollow" className="btn-cta mt-2 inline-flex px-6 py-3">{cta} →</Link>
            <PinButton pagePath={path} description={p.description} />
          </div>
        </div>
      </header>

      <VideoSection video={videoForPage(path)} note="This page follows the route in the video, day by day." />

      <section aria-labelledby="days" className="space-y-4">
        <h2 id="days" className="font-display text-2xl font-bold text-brand sm:text-3xl">Day by day</h2>
        <ol className="space-y-4">
          {p.plan.map((d, i) => (
            <li key={d.title} id={`day-${i + 1}`} className="card scroll-mt-24 space-y-3 p-5">
              <div>
                <p className="text-lg font-semibold">Day {i + 1} · {d.title}</p>
                <p className="text-sm text-muted">📍 {d.area}</p>
              </div>
              <ol className="space-y-2.5 border-l-2 border-sun/60 pl-4">
                {d.stops.map((s) => (
                  <li key={s.name}>
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-muted">{s.what}</p>
                    {s.book && ownTours && (
                      <AffiliateLink partner={ownTours.partner} url={ownTours.url} ctx={ctx} page={path} className="mt-1 inline-flex text-sm font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand">
                        🎟️ Tickets on {partnerById(ownTours.partner)!.label}
                      </AffiliateLink>
                    )}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
        {p.ticketBudget && <p className="card p-4 font-semibold">🎟️ Ticket budget: <span className="font-normal">{p.ticketBudget}</span></p>}
        {(hotel || tours || ownTours) && (
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            {hotel && <AffiliateLink partner={hotel.id} ctx={ctx} page={path}>🏨 Where to stay in {p.city}</AffiliateLink>}
            {ownTours ? (
              <AffiliateLink partner={ownTours.partner} url={ownTours.url} ctx={ctx} page={path}>🎟️ Book tours in {p.city}</AffiliateLink>
            ) : (
              tours && <AffiliateLink partner={tours.id} ctx={ctx} page={path}>🎟️ Book tours in {p.city}</AffiliateLink>
            )}
          </p>
        )}
      </section>

      <section aria-labelledby="tips" className="space-y-3">
        <h2 id="tips" className="font-display text-2xl font-bold text-brand sm:text-3xl">Before you go</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {p.tips.map((t) => (
            <li key={t.name} className="card p-4">
              <p className="font-semibold">{t.name}</p>
              <p className="text-muted">{t.what}</p>
            </li>
          ))}
        </ul>
        {(esim || ownEsim || insurance) && (
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            {ownEsim ? (
              <AffiliateLink partner={ownEsim.partner} url={ownEsim.url} ctx={{ country: c.name }} page={path}>📶 Get a {c.name} eSIM ({partnerById(ownEsim.partner)!.label})</AffiliateLink>
            ) : (
              esim && <AffiliateLink partner={esim.id} ctx={{ country: c.name }} page={path}>📶 Get a {c.name} eSIM ({esim.label})</AffiliateLink>
            )}
            {insurance && <AffiliateLink partner={insurance.id} ctx={{ country: c.name }} page={path}>🛡️ Travel insurance ({insurance.label})</AffiliateLink>}
          </p>
        )}
        {(hotel || tours || ownTours || esim || ownEsim || insurance) && <AffiliateDisclosure />}
      </section>

      <section aria-labelledby="cost" className="space-y-4">
        <h2 id="cost" className="font-display text-2xl font-bold text-brand sm:text-3xl">How much {p.days} days in {p.city} costs</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {TIERS.map((t, i) => (
            <div key={t.name} className="card p-5">
              <p className="text-sm font-semibold text-muted"><span aria-hidden>{t.emoji}</span> {t.name}</p>
              <p className="mt-1 font-display text-3xl font-bold text-brand">{usd(totals[i])}</p>
              <p className="mt-1 text-xs text-muted">{t.what}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted">Per person, in US dollars, for stays, food, local transport and activities, using our typical daily budget for {c.name}. Flights aren&apos;t included. These are estimates.</p>
        {/* TODO(Aastha): these use our general South Korea daily budget from destinations.ts, not Seoul-specific figures. Add dailyUsd to the Seoul highlight if you want Seoul's own numbers. */}
      </section>

      <section aria-labelledby="faq" className="space-y-3">
        <h2 id="faq" className="font-display text-2xl font-bold text-brand sm:text-3xl">Questions about this trip</h2>
        {p.faqs.map((f) => (
          <details key={f.q} className="card p-4" open>
            <summary className="cursor-pointer font-semibold">{f.q}</summary>
            <p className="mt-2 text-muted">{f.a}</p>
          </details>
        ))}
      </section>

      <p className="text-xs text-muted">
        {p.checkedNote ?? "Opening days, ceremony times, visiting hours and show times can change: check before you go."}
        {p.sources.length > 0 && " Sources: "}
        {p.sources.map((src, i) => (
          <span key={src.url}>
            {i > 0 && " · "}
            <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{src.label}</a>
          </span>
        ))}
      </p>

      <section className="rounded-3xl bg-sun-tint p-6 text-center sm:p-10">
        <h2 className="font-display text-2xl font-bold text-brand sm:text-3xl">Make it yours</h2>
        <p className="mx-auto mt-2 max-w-xl">Add {p.city} to the planner, pick your dates and style, and change anything you like.</p>
        <Link href={cityPlanHref(p)} rel="nofollow" className="btn-cta mt-4 inline-flex px-6 py-3">{cta} →</Link>
        <p className="mt-4 text-sm">
          <Link href={`/guides/${c.id}`} className="text-brand underline underline-offset-4">{c.name} travel guide: weather, costs and more places</Link>
        </p>
      </section>
    </article>
  );
}
