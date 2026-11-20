"use client";
import { useState } from "react";
import Link from "next/link";
import { inspoPhoto, monthName, surprise, whyItFits, type Pick } from "@/lib/inspiration";
import { Postcard } from "@/components/postcard/Postcard";
import { useBucket } from "./useBucket";

type Prefs = { traveler_types?: string[] | null; budget_style?: string | null };

/** 🎲 Spin the globe → a place that fits their vibe & budget and is good soon. */
export function SurpriseMe({ prefs, skipCodes, onList }: { prefs: Prefs; skipCodes: string[]; onList: string[] }) {
  const [pick, setPick] = useState<Pick | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const bucket = useBucket(onList);

  function spin() {
    setSpinning(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => {
      let p = surprise(prefs, { skipCodes, avoid: seen });
      if (!p) {
        setSeen([]);
        p = surprise(prefs, { skipCodes });
      }
      setPick(p);
      if (p) setSeen((s) => [...s, p!.id]);
      setSpinning(false);
    }, reduced ? 150 : 1100);
  }

  const img = pick ? inspoPhoto(pick.id, 960) : null;

  return (
    <section className="card relative overflow-hidden p-6 sm:p-8">
      <div className="grid items-center gap-6 md:grid-cols-[1fr_1.1fr]">
        <div className="text-center md:text-left">
          <h2 className="font-display text-3xl font-semibold text-brand">🎲 Can&apos;t decide? Spin the globe</h2>
          <p className="mt-1 text-muted">We&apos;ll pick somewhere that fits your vibe and budget, and is lovely soon.</p>
          <button onClick={spin} disabled={spinning} className="btn-primary mt-5 px-6 py-3 text-base">
            <span className="inline-block text-xl" style={spinning ? { animation: "spinGlobe 1.1s ease-in-out" } : undefined} aria-hidden>🌍</span>
            {spinning ? "Spinning…" : pick ? "Spin again" : "Surprise me"}
          </button>
        </div>
        <div aria-live="polite" className="min-h-[120px]">
          {pick ? (
            <Postcard key={pick.id} img={img?.url ?? null} alt={`${pick.inspo.spot}, ${pick.country.name}`} caption={`How about ${pick.inspo.spot}?`} stamp={pick.flag} className="motion-safe:animate-[fadeUp_0.6s_ease-out] md:-rotate-1">
              <p className="mt-1 text-sm font-medium">{pick.inspo.hook}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-sun-tint px-2.5 py-1 font-semibold text-ink">✨ {whyItFits(pick)}</span>
                {pick.nextMonth != null && <span className="rounded-full bg-surface-2 px-2.5 py-1 font-medium">📅 Go in {monthName(pick.nextMonth)}</span>}
                <span className="rounded-full bg-surface-2 px-2.5 py-1 font-medium">🗓️ {pick.days} days · ~${pick.dailyUsd}/day</span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <button
                  onClick={() => bucket.add(pick.country.code, pick.country.name)}
                  disabled={bucket.has(pick.country.code) || bucket.busy === pick.country.code}
                  className="text-sm font-semibold text-pin-ink disabled:text-sea"
                >
                  {bucket.has(pick.country.code) ? "💛 On your list" : "❤️ Add to list"}
                </button>
                <Link href={`/explore?add=${pick.id}`} className="text-sm font-semibold text-brand underline underline-offset-4">Plan this →</Link>
              </div>
            </Postcard>
          ) : spinning ? null : (
            <div className="grid h-full min-h-[200px] place-items-center rounded-[20px] border-2 border-dashed border-line text-center text-muted">
              <div>
                <div className="text-5xl" aria-hidden>🗺️</div>
                <p className="mt-2 text-sm">Your surprise destination appears here</p>
              </div>
            </div>
          )}
          {spinning && <div className="grid min-h-[200px] place-items-center text-6xl" aria-label="Spinning the globe"><span style={{ animation: "spinGlobe 1.1s ease-in-out" }}>🌍</span></div>}
        </div>
      </div>
    </section>
  );
}
