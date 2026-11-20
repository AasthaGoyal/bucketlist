"use client";
import clsx from "clsx";
import { MONTHS, bestLabel, type ClimateSummary } from "@/lib/climate";

const SEASON_TINT: Record<string, string> = {
  Winter: "var(--sky)",
  Spring: "#e05297",
  Summer: "var(--sun)",
  Autumn: "#e08a2b",
  "Dry season": "var(--sun)",
  "Wet season": "var(--sky)",
};

export function SeasonBoxes({ climate }: { climate: ClimateSummary }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {climate.boxes.map((b) => {
        const tint = SEASON_TINT[b.name] ?? "var(--brand)";
        const isBest = b.months.some((m) => climate.best.includes(m));
        const isShoulder = !isBest && b.months.some((m) => climate.shoulder.includes(m));
        return (
          <div
            key={b.label + b.name}
            className="relative rounded-xl border p-2.5 text-left"
            style={{ borderColor: `color-mix(in srgb, ${tint} 40%, transparent)`, background: `color-mix(in srgb, ${tint} 9%, transparent)` }}
          >
            {isBest && <span className="absolute right-2 top-2 text-xs" title="Includes some of the best-weather months">✨</span>}
            {isShoulder && <span className="absolute right-2 top-2 text-xs" title="Includes shoulder months: good weather, lower prices">💸</span>}
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{b.label}</div>
            <div className="mt-0.5 font-semibold">
              {b.emoji} {b.name}
            </div>
            <div className="text-sm">
              {b.low}–{b.high}°C
            </div>
            {b.note && <div className="mt-0.5 text-[11px] leading-tight text-muted">{b.note}</div>}
          </div>
        );
      })}
    </div>
  );
}

export function MonthStrip({ climate, selected }: { climate: ClimateSummary; busy?: number[]; selected?: number[] }) {
  const sweet = climate.best.filter((m) => !climate.peak.includes(m));
  return (
    <div>
      <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
        {climate.normals.map((n, m) => {
          const best = climate.best.includes(m);
          const shoulder = climate.shoulder.includes(m);
          const peak = climate.peak.includes(m);
          const picked = selected?.includes(m);
          const kind = best ? "best weather" : shoulder ? "shoulder season (good weather, lower prices)" : "low season";
          return (
            <div
              key={m}
              title={`${MONTHS[m]}: ${climate.labels[m].word}, ${Math.round(n.low)}–${Math.round(n.high)}°C, ~${n.rainyDays} rainy days · ${kind}${peak ? " · peak crowds & prices" : ""}`}
              className={clsx(
                "relative rounded-lg px-0.5 pb-1 pt-1.5 text-center",
                best ? "bg-sea/15 ring-1 ring-sea/50" : shoulder ? "border border-dashed border-sun bg-sun/10" : "bg-surface-2 opacity-80",
                picked && "outline outline-2 outline-brand",
              )}
            >
              <div className="text-[10px] font-semibold uppercase text-muted">{MONTHS[m]}</div>
              <div className="text-base leading-tight">{climate.labels[m].emoji}</div>
              <div className="text-[11px] font-medium">{Math.round(n.high)}°</div>
              <div className="h-3 text-[10px] leading-3">{peak ? "👥" : shoulder ? "💸" : best ? "✨" : ""}</div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 space-y-0.5 text-sm">
        <p>
          <span className="font-semibold text-sea">✨ Best weather: {climate.bestLabel}</span>
          {sweet.length > 0 && sweet.length < climate.best.length && (
            <span className="text-muted"> · 🎯 sweet spot {bestLabel(sweet)} (great weather, outside peak)</span>
          )}
        </p>
        {climate.shoulder.length > 0 && (
          <p>
            <span className="font-semibold" style={{ color: "color-mix(in srgb, var(--sun) 75%, var(--ink))" }}>💸 Shoulder: {climate.shoulderLabel}</span>
            <span className="text-muted"> · still good weather, fewer crowds, typically lower prices</span>
          </p>
        )}
        {climate.peak.length > 0 && (
          <p>
            <span className="font-semibold">👥 Peak: {climate.peakLabel}</span>
            <span className="text-muted"> · busiest & priciest, book early</span>
          </p>
        )}
      </div>
    </div>
  );
}

export function WeatherSkeleton() {
  return (
    <div className="animate-pulse space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-surface-2" />)}
      </div>
      <div className="h-14 rounded-xl bg-surface-2" />
      <p className="text-xs text-muted">🌦 Loading 10 years of weather…</p>
    </div>
  );
}
