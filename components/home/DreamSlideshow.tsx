"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { useBucket } from "./useBucket";

export type Slide = {
  id: string;
  spot: string;
  country: string;
  code: string;
  flag: string;
  img: string;
  /** optional srcset so phones get a phone-sized photo */
  srcSet?: string;
  /** optional phone srcset, cropped to the phone box's shape (slidePhoneSrcSet) */
  phoneSrcSet?: string;
  credit: string;
  page: string;
  best: string;
  hook: string;
  quote: { text: string; by: string };
  planHref: string;
};

const INTERVAL = 6500;

/** Big crossfading photo slideshow with a travel quote on each slide. */
export function DreamSlideshow({ slides, onList = [], signedIn = true }: { slides: Slide[]; onList?: string[]; signedIn?: boolean }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);
  const touchX = useRef<number | null>(null);
  const bucket = useBucket(onList);
  const n = slides.length;
  // photos that may download: the shown one and the next, plus any already seen (so going back is instant)
  // The next photo waits until the page has finished loading, so it never slows the first one.
  // Signed out (the landing page) the slideshow is below the first screen, so no photo downloads and it doesn't
  // rotate until it's near the screen: the first photo used to compete with the hero logo, the page's LCP
  // (Lighthouse mobile, weekly report 24 Dec 2026), and not before the page's load event. Signed in it's the
  // top of /home, so it starts at once.
  const boxRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(signedIn);
  useEffect(() => {
    if (near || !boxRef.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "400px 0px" });
    io.observe(boxRef.current);
    return () => io.disconnect();
  }, [near]);
  const [ready, setReady] = useState<Set<number>>(() => new Set(signedIn ? [0] : []));
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (document.readyState === "complete") return setLoaded(true);
    const on = () => setLoaded(true);
    window.addEventListener("load", on, { once: true });
    return () => window.removeEventListener("load", on);
  }, []);
  useEffect(() => {
    // signed out: also wait for the page's load event, so on tall phones (slideshow inside the 400px margin)
    // its photos still never compete with the logo
    if (!near || (!signedIn && !loaded)) return;
    const want = loaded ? [i, (i + 1) % n] : [i];
    setReady((r) => (want.every((k) => r.has(k)) ? r : new Set([...r, ...want])));
  }, [i, n, loaded, near, signedIn]);

  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
  }, []);

  useEffect(() => {
    if (!near || paused || hover || reduced || n < 2) return;
    const t = setTimeout(() => go(1), INTERVAL);
    return () => clearTimeout(t);
  }, [i, near, paused, hover, reduced, n, go]);

  if (!n) return null;
  const s = slides[i];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Places to dream about"
      ref={boxRef}
      className="relative overflow-hidden rounded-[28px] bg-brand shadow-[0_16px_40px_rgba(11,58,126,0.25)]"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      <div className="relative h-[460px] sm:h-[520px]">
        {slides.map((sl, k) => ready.has(k) && (
          <picture key={sl.id}>
          {sl.phoneSrcSet && <source media="(max-width: 639px)" srcSet={sl.phoneSrcSet} sizes="100vw" />}
          <img
            src={sl.img}
            srcSet={sl.srcSet}
            sizes="(min-width: 1152px) 1152px, 100vw"
            alt={`${sl.spot}, ${sl.country}`}
            // signed out, the big logo above is the main image, so the first slide must not compete with it
            fetchPriority={k === 0 ? (signedIn ? "high" : "auto") : "low"}
            decoding="async"
            className={clsx(
              "absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[1200ms] ease-out",
              k === i ? "scale-100 opacity-100" : "scale-105 opacity-0",
            )}
            aria-hidden={k !== i}
          />
          </picture>
        ))}
        {/* scrim so white text always reads */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#06213f]/90 via-[#06213f]/35 to-transparent" aria-hidden />

        {/* quote */}
        <figure key={`q${i}`} className="absolute inset-x-0 top-0 p-6 pt-16 sm:p-10 sm:pr-40 motion-safe:animate-[fadeUp_0.9s_ease-out]">
          <blockquote className="max-w-2xl font-display text-2xl font-semibold leading-snug text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)] sm:text-4xl">
            “{s.quote.text}”
          </blockquote>
          <figcaption className="mt-2 text-sm font-medium text-white/90 drop-shadow">— {s.quote.by}</figcaption>
        </figure>

        {/* place + actions */}
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-6 sm:p-10" aria-live="polite">
          <div className="text-white">
            <p className="font-[family-name:var(--font-hand)] text-3xl font-bold leading-none text-sun drop-shadow">{s.flag} {s.spot}</p>
            <p className="mt-1 text-base font-semibold sm:text-lg">{s.hook}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold backdrop-blur">
              ✨ Best time: {s.best}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {signedIn ? (
              <button
                onClick={() => bucket.add(s.code, s.country)}
                disabled={bucket.has(s.code) || bucket.busy === s.code}
                className="btn bg-white text-brand shadow-sm hover:bg-white/90 disabled:opacity-100"
              >
                {bucket.has(s.code) ? "💛 On your bucket list" : bucket.busy === s.code ? "Adding…" : "❤️ Add to bucket list"}
              </button>
            ) : (
              <Link href="/signup" className="btn bg-white text-brand shadow-sm hover:bg-white/90">❤️ Save it: sign up</Link>
            )}
            <Link href={s.planHref} className="btn border border-white/70 text-white hover:bg-white/15">Plan this →</Link>
          </div>
        </div>

        {/* controls */}
        <div className="absolute right-4 top-4 flex items-center gap-1.5 sm:right-6 sm:top-6">
          <button onClick={() => go(-1)} className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/35" aria-label="Previous place">‹</button>
          <button
            onClick={() => setPaused((p) => !p)}
            className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-sm text-white backdrop-blur hover:bg-white/35"
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
          >
            {paused || reduced ? "▶" : "❚❚"}
          </button>
          <button onClick={() => go(1)} className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/35" aria-label="Next place">›</button>
        </div>
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5" role="tablist" aria-label="Choose a place">
          {slides.map((sl, k) => (
            <button
              key={sl.id}
              role="tab"
              aria-selected={k === i}
              aria-label={sl.spot}
              onClick={() => setI(k)}
              className={clsx("h-2 rounded-full transition-all", k === i ? "w-6 bg-sun" : "w-2 bg-white/60 hover:bg-white")}
            />
          ))}
        </div>
        <a href={s.page} target="_blank" rel="noreferrer" className="absolute bottom-3 right-4 text-[10px] text-white/70 underline-offset-2 hover:underline">
          {s.credit}
        </a>
      </div>
    </section>
  );
}
