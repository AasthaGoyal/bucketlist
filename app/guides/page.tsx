import type { Metadata } from "next";
import Link from "next/link";
import { allItineraryPages, itineraryPath } from "@/lib/guide/itineraries";
import { CITY_COUNTRY_IDS, cityPath } from "@/lib/guide/cities";
import { COUNTRIES } from "@/lib/guide/destinations";
import { flag } from "@/lib/guide/search";
import { inspoPhoto, INSPO } from "@/lib/inspiration";
import { countriesByRegion, usd } from "@/lib/guide/guide-page";

export const metadata: Metadata = {
  title: { absolute: `Travel guides for ${COUNTRIES.length} countries: best time & cost per day` },
  description: `When to go, how many days you need, what it costs per day and the top places, for ${COUNTRIES.length} countries from Japan to Switzerland.`,
  alternates: { canonical: "/guides" },
  openGraph: {
    title: `Travel guides for ${COUNTRIES.length} countries | Bucketlist`,
    description: "When to go, how many days you need and what it costs per day, for every country we cover.",
    url: "/guides",
    images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
  },
};

export default function GuidesIndex() {
  return (
    <div className="space-y-10">
      <header className="mx-auto max-w-2xl text-center">
        <h1 className="font-display text-4xl font-bold text-brand sm:text-5xl">Travel guides</h1>
        <p className="mt-3 text-lg text-muted">
          The best time to visit, how many days you need, what it costs per day and the places worth your time, for {COUNTRIES.length} countries.
        </p>
      </header>
      {countriesByRegion().map(({ region, countries }) => (
        <section key={region} aria-labelledby={`r-${region}`} className="space-y-4">
          <h2 id={`r-${region}`} className="font-display text-2xl font-bold text-brand">{region}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {countries.map((c) => {
              const p = inspoPhoto(c.id, 500);
              return (
                <li key={c.id}>
                  <Link href={`/guides/${c.id}`} className="group block overflow-hidden rounded-2xl bg-surface shadow-sm ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-md">
                    <div className="aspect-[4/3] bg-surface-2">
                      {p && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.url} alt={INSPO[c.id] ? `${INSPO[c.id].spot}, ${c.name}` : c.name} loading="lazy" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="p-3">
                      <p className="font-semibold group-hover:text-brand">{flag(c.iso2)} {c.name}</p>
                      <p className="text-xs text-muted">Ideal {c.days.ideal} days · from {usd(c.dailyUsd[0])}/day</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section aria-labelledby="itins" className="space-y-4">
        <h2 id="itins" className="font-display text-2xl font-bold text-brand">Ready-made itineraries</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {COUNTRIES.filter((c) => allItineraryPages().some((t) => t.country.id === c.id)).map((c) => (
            <li key={c.id} className="card flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
              <span className="font-semibold">{flag(c.iso2)} {c.name}</span>
              {allItineraryPages().filter((t) => t.country.id === c.id).map((t) => (
                <Link key={t.days} href={itineraryPath(c, t.days)} className="text-sm font-semibold text-brand underline underline-offset-4">{t.days} days</Link>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="cities" className="space-y-4">
        <h2 id="cities" className="font-display text-2xl font-bold text-brand">City & region guides</h2>
        <ul className="space-y-2">
          {COUNTRIES.filter((c) => CITY_COUNTRY_IDS.includes(c.id)).map((c) => (
            <li key={c.id} className="card flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
              <span className="font-semibold">{flag(c.iso2)} {c.name}</span>
              {c.highlights.map((h) => (
                <Link key={h.name} href={cityPath(c, h)} className="text-sm font-semibold text-brand underline underline-offset-4">{h.name}</Link>
              ))}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
