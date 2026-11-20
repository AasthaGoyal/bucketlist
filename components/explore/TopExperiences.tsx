"use client";
import { useEffect, useRef, useState } from "react";
import type { Experience } from "@/lib/viator";
import { ExperienceCard } from "@/components/itinerary/ExperienceCard";

/** 🎟️ Top 3 bookable experiences for a place, loaded when the card scrolls into view. Hidden if none. */
export function TopExperiences({ name, lat, lng, currency }: { name: string; lat: number; lng: number; currency: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [data, setData] = useState<{ list: Experience[]; disclosure: string } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const q = new URLSearchParams({ name, lat: String(lat), lng: String(lng), currency, limit: "3" });
    fetch(`/api/experiences?${q}`)
      .then((r) => (r.ok ? r.json() : { experiences: [] }))
      .then((j) => alive && setData({ list: j.experiences ?? [], disclosure: j.disclosure ?? "" }))
      .catch(() => alive && setData({ list: [], disclosure: "" }));
    return () => {
      alive = false;
    };
  }, [visible, name, lat, lng, currency]);

  if (data && !data.list.length) return <div ref={box} />;
  return (
    <div ref={box} className="border-t border-line p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-brand">🎟️ Top experiences in {name}</h3>
        <span className="text-[11px] text-muted">via Viator · bookable</span>
      </div>
      {!data ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((k) => <div key={k} className="h-56 animate-pulse rounded-[16px] bg-surface-2" />)}
        </div>
      ) : (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {data.list.map((exp) => <ExperienceCard key={exp.code} exp={exp} compact />)}
          </div>
          <p className="mt-2 text-[11px] text-muted">Add them to your trip from the 🎟️ Tours &amp; tickets tray after you build it. {data.disclosure}</p>
        </>
      )}
    </div>
  );
}
