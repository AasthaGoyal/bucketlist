import type { Metadata } from "next";
import Link from "next/link";
import { COUNTRIES } from "@/lib/guide/destinations";
import { INSPO, inspoPhoto, inspoSrcSet, quoteFor } from "@/lib/inspiration";
import { bestLabel } from "@/lib/climate";
import { flag } from "@/lib/guide/search";
import { SITE_URL } from "@/lib/guide/guide-page";
import { SkyHero } from "@/components/SkyHero";
import { LogoArt } from "@/components/Logo";
import { DreamSlideshow, type Slide } from "@/components/home/DreamSlideshow";
import { Postcard } from "@/components/postcard/Postcard";
import { YOUTUBE_CHANNEL } from "@/lib/guide/videos";
import { ConsentedScript } from "@/components/analytics/ConsentedScript";

const TRAVELPAYOUTS_SRC = "https://emrldtp.cc/NjA4MDA1.js?t=608005";
const TRAVELPAYOUTS_ATTRS = { "data-cmp-ab": "2" };

const GUIDES = ["japan", "italy", "switzerland", "thailand", "greece", "new-zealand"];

const SLIDES = ["switzerland", "greece", "japan", "peru", "norway", "morocco", "new-zealand", "italy"];

const PILLARS = [
  { id: "italy", caption: "Every place checked ✅", text: "Open now, rated 4.0+ and reviewed this year. No closed cafés, no made-up places, no stale top-10 lists." },
  { id: "switzerland", caption: "The journey, planned too 🚆", text: "Scenic trains, ferries and flights between your stops, with real travel times and lighter arrival days." },
  { id: "japan", caption: "From dream to plan 🗺️", text: "Pin your bucket list, see the best and best-value months, then turn it into a day-by-day trip." },
];

const TITLE = "Bucketlist: free trip planner with day-by-day itineraries";
const DESCRIPTION =
  "Free trip planner: see the best time to visit, cost per day and how many days you need, then get a day-by-day itinerary of open, 4★+ places reviewed this year.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/" },
};

/** Tells Google the site's name and logo (shown next to search results). */
const SITE_JSON_LD = [
  { "@context": "https://schema.org", "@type": "WebSite", name: "Bucketlist", alternateName: "My Bucketlist Travel", url: `${SITE_URL}/` },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Bucketlist",
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/brand/bucketlist-logo-640.png`,
    sameAs: [YOUTUBE_CHANNEL.url],
  },
];

export default function Landing() {
  // signed-in visitors are sent to /home by the middleware (lib/route-access.ts), so this page is the same for everyone

  const slides: Slide[] = SLIDES.map((id, k) => {
    const c = COUNTRIES.find((x) => x.id === id)!;
    const i = INSPO[id];
    const p = inspoPhoto(id, 1280)!;
    return { id, spot: i.spot, country: c.name, code: c.code, flag: flag(c.iso2), img: p.url, srcSet: inspoSrcSet(id), credit: p.credit, page: p.page, best: bestLabel(i.best), hook: i.hook, quote: quoteFor(k), planHref: `/explore?add=${id}` };
  });

  return (
    <div className="space-y-16">
      {/* Travelpayouts site verification ("Drive"). Homepage only on purpose: it auto-rewrites travel links, and our
          own partner links elsewhere are built by lib/affiliates.ts. It may set cookies, so it waits for consent from
          European visitors (lib/consent.ts). */}
      <ConsentedScript src={TRAVELPAYOUTS_SRC} attrs={TRAVELPAYOUTS_ATTRS} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }} />
      <SkyHero className="pb-14 pt-10 sm:pb-20 sm:pt-14">
        <div className="grid items-center gap-8 md:grid-cols-[1.15fr_1fr]">
          <div className="text-center md:text-left">
            <p className="font-display text-3xl font-semibold leading-tight tracking-tight text-brand sm:text-4xl">
              Dream it. Plan it.{" "}
              <span className="font-[family-name:var(--font-hand)] text-4xl text-white [-webkit-text-stroke:1.5px_var(--brand)] [paint-order:stroke_fill] sm:text-5xl">Go!</span>
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-brand sm:text-5xl">
              Free trip planner: your day-by-day itinerary, built around your budget
            </h1>
            <p className="mx-auto mt-5 max-w-lg text-lg font-medium text-brand md:mx-0">
              Bucketlist turns the places you dream about into real trips, with plans built around how you travel and every place checked against this year&apos;s reviews.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start">
              <Link href="/explore" className="btn-cta px-8 py-3.5 text-base">Start planning, no sign-up</Link>
              <Link href="/signup" className="btn border border-brand/20 bg-white/80 px-8 py-3.5 text-base text-brand hover:bg-white">Create free account</Link>
            </div>
            <p className="mt-3 text-sm text-brand md:text-left">
              Already have an account? <Link href="/login" className="font-semibold underline underline-offset-2">Log in</Link>
            </p>
          </div>
          <div className="mx-auto -my-6 w-72 sm:w-96 md:w-full md:max-w-[500px]">
            <LogoArt priority />
          </div>
        </div>
      </SkyHero>

      <DreamSlideshow slides={slides} signedIn={false} />

      <section aria-labelledby="why" className="space-y-8">
        <div className="text-center">
          <h2 id="why" className="font-display text-4xl font-semibold text-brand">Why travellers love Bucketlist</h2>
          <p className="mt-1 text-muted">
            <span className="rounded-full bg-leaf-tint px-3 py-1 text-sm font-semibold text-sea">Zero made-up places</span>
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {PILLARS.map((p, k) => (
            <Postcard key={p.caption} img={inspoPhoto(p.id, 960)?.url ?? null} srcSet={inspoSrcSet(p.id, { card: "4:3" })} alt="" caption={p.caption} className={k === 1 ? "md:rotate-1" : "md:-rotate-1"}>
              <p className="text-[15px] leading-relaxed text-muted">{p.text}</p>
            </Postcard>
          ))}
        </div>
        <div className="text-center">
          <Link href="/explore" className="btn-primary px-8 py-3 text-base">Start planning, free</Link>
        </div>
      </section>

      <section aria-labelledby="guides" className="space-y-5">
        <div className="text-center">
          <h2 id="guides" className="font-display text-3xl font-semibold text-brand sm:text-4xl">Not sure where to go yet?</h2>
          <p className="mt-1 text-muted">Best time to visit, days needed and cost per day, for {COUNTRIES.length} countries.</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {GUIDES.map((id) => {
            const c = COUNTRIES.find((x) => x.id === id)!;
            const p = inspoPhoto(id, 500);
            return (
              <li key={id}>
                <Link href={`/guides/${id}`} className="group block overflow-hidden rounded-2xl bg-surface shadow-sm ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="aspect-[4/3] bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p && <img src={p.url} alt={`${INSPO[id].spot}, ${c.name}`} loading="lazy" className="h-full w-full object-cover" />}
                  </div>
                  <p className="p-2.5 text-sm font-semibold group-hover:text-brand">{flag(c.iso2)} {c.name}</p>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="text-center">
          <Link href="/guides" className="font-semibold text-brand underline-offset-2 hover:underline">See all travel guides →</Link>
        </div>
      </section>
    </div>
  );
}
