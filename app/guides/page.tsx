import type { Metadata } from "next";
import Link from "next/link";
import { COUNTRIES } from "@/lib/guide/destinations";
import { flag } from "@/lib/guide/search";
import { inspoPhoto, INSPO } from "@/lib/inspiration";
import { countriesByRegion, usd } from "@/lib/guide/guide-page";

export const metadata: Metadata = {
  title: { absolute: `Travel guides for ${COUNTRIES.length} countries: best time to visit & cost per day | Bucketlist` },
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
    </div>
  );
}
