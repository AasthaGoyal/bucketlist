"use client";
import { outHrefForUrl } from "@/lib/affiliates";
import clsx from "clsx";
import type { Experience } from "@/lib/viator";
import { LOCALE, fmtDuration, fmtMoney } from "@/lib/itinerary";

/** A bookable Viator experience: photo, rating, duration, from-price and "Book on Viator ↗". */
export function ExperienceCard({ exp, compact, children, className }: { exp: Experience; compact?: boolean; children?: React.ReactNode; className?: string }) {
  return (
    <article className={clsx("flex flex-col overflow-hidden rounded-[16px] border border-line bg-white shadow-sm", className)}>
      <div className={clsx("relative bg-surface-2", compact ? "h-24" : "h-28")}>
        {exp.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={exp.image} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
        <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand shadow-sm">🎟️ Bookable</span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">{exp.title}</p>
        <p className="text-xs text-muted">
          ⭐ {exp.rating.toFixed(1)} · {exp.reviews.toLocaleString(LOCALE)} reviews{exp.durationMin ? ` · ⏱ ${fmtDuration(exp.durationMin)}` : ""}
        </p>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {exp.fromPrice != null && <span className="font-semibold text-ink">from {fmtMoney(exp.fromPrice, exp.currency)}</span>}
          {exp.freeCancellation && <span className="rounded-full bg-leaf-tint px-2 py-0.5 font-semibold text-sea">✓ Free cancellation</span>}
        </div>
        {children}
        <a
          href={outHrefForUrl("viator", exp.url, "/trips/itinerary")}
          target="_blank"
          rel="sponsored nofollow noopener"
          onPointerDown={(e) => e.stopPropagation()}
          className="mt-auto pt-1 text-xs font-semibold text-brand underline underline-offset-2"
        >
          Book on Viator ↗
        </a>
      </div>
    </article>
  );
}
