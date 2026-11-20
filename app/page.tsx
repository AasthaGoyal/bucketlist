import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { COUNTRIES } from "@/lib/guide/destinations";
import { INSPO, inspoPhoto, quoteFor } from "@/lib/inspiration";
import { bestLabel } from "@/lib/climate";
import { flag } from "@/lib/guide/search";
import { SkyHero } from "@/components/SkyHero";
import { LogoArt } from "@/components/Logo";
import { DreamSlideshow, type Slide } from "@/components/home/DreamSlideshow";
import { Postcard } from "@/components/postcard/Postcard";

const SLIDES = ["switzerland", "greece", "japan", "peru", "norway", "morocco", "new-zealand", "italy"];

const PILLARS = [
  { id: "italy", caption: "Every place checked ✅", text: "Open now, rated 4.0+ and reviewed this year. No closed cafés, no made-up places, no stale top-10 lists." },
  { id: "switzerland", caption: "The journey, planned too 🚆", text: "Scenic trains, ferries and flights between your stops, with real travel times and lighter arrival days." },
  { id: "japan", caption: "From dream to plan 🗺️", text: "Pin your bucket list, see the best and best-value months, then turn it into a day-by-day trip." },
];

export default async function Landing() {
  const { user } = await getUser();
  if (user) redirect("/home");

  const slides: Slide[] = SLIDES.map((id, k) => {
    const c = COUNTRIES.find((x) => x.id === id)!;
    const i = INSPO[id];
    const p = inspoPhoto(id, 1280)!;
    return { id, spot: i.spot, country: c.name, code: c.code, flag: flag(c.iso2), img: p.url, credit: p.credit, page: p.page, best: bestLabel(i.best), hook: i.hook, quote: quoteFor(k), planHref: "/signup" };
  });

  return (
    <div className="space-y-16">
      <SkyHero className="pb-14 pt-10 sm:pb-20 sm:pt-14">
        <div className="grid items-center gap-8 md:grid-cols-[1.15fr_1fr]">
          <div className="text-center md:text-left">
            <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight text-brand sm:text-7xl">
              Dream it.
              <br />
              Plan it.
              <br />
              <span className="font-[family-name:var(--font-hand)] text-6xl text-white [-webkit-text-stroke:2px_var(--brand)] [paint-order:stroke_fill] sm:text-8xl">Go!</span>
            </h1>
            <p className="mx-auto mt-5 max-w-lg text-lg font-medium text-brand md:mx-0">
              Bucketlist turns the places you dream about into real trips, with plans built around how you travel and every place checked against this year&apos;s reviews.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start">
              <Link href="/signup" className="btn-cta px-8 py-3.5 text-base">Start my bucket list, free</Link>
              <Link href="/login" className="btn border border-brand/20 bg-white/80 px-8 py-3.5 text-base text-brand hover:bg-white">Log in</Link>
            </div>
          </div>
          <div className="mx-auto w-64 sm:w-80 md:w-full md:max-w-[420px]">
            <LogoArt priority className="rounded-[40px]" />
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
            <Postcard key={p.caption} img={inspoPhoto(p.id, 960)?.url ?? null} alt="" caption={p.caption} className={k === 1 ? "md:rotate-1" : "md:-rotate-1"}>
              <p className="text-[15px] leading-relaxed text-muted">{p.text}</p>
            </Postcard>
          ))}
        </div>
        <div className="text-center">
          <Link href="/signup" className="btn-primary px-8 py-3 text-base">Create my free account</Link>
        </div>
      </section>
    </div>
  );
}
