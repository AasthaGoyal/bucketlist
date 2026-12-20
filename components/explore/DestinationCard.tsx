"use client";
import { useState } from "react";
import clsx from "clsx";
import { motion } from "motion/react";
import type { ClimateSummary } from "@/lib/climate";
import { climateKey, countryPlaces, startPlaceName, suggestedDays, type CountryPlace, type Destination, type Leg } from "@/lib/explore";
import type { Pt } from "@/lib/route";
import { BUDGET_STYLES, flag, getGuide, type BudgetTier } from "@/lib/guide/search";
import { convertUsd } from "@/lib/fx";
import { fmtMoney } from "@/lib/itinerary";
import { MonthStrip, SeasonBoxes, WeatherSkeleton } from "./Weather";
import { inspoPhoto } from "@/lib/inspiration";
import { usePhoto } from "@/components/usePhoto";
import { TopExperiences } from "./TopExperiences";

const TIER_META: Record<BudgetTier, { emoji: string; label: string }> = {
  backpacker: { emoji: "🎒", label: "Backpacker" },
  comfortable: { emoji: "💳", label: "Comfortable" },
  luxury: { emoji: "💎", label: "Luxury" },
};

export function DestinationCard({
  dest,
  legs,
  from,
  index,
  count,
  climates,
  climateErrors,
  currency,
  rate,
  selectedMonths,
  onChange,
  onMove,
  onRemove,
}: {
  dest: Destination;
  /** This destination's legs in travel order (from the whole-trip route). */
  legs: Leg[];
  /** Where the traveller arrives from (previous stop), if any. */
  from: Pt | null;
  index: number;
  count: number;
  climates: Record<string, ClimateSummary | undefined>;
  climateErrors: Record<string, string | undefined>;
  currency: string;
  rate: number;
  selectedMonths: number[];
  onChange: (d: Destination) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const hit = dest.source.type === "guide" ? getGuide(dest.source.id) : null;
  const isCountry = hit?.type === "country";
  const name = dest.source.type === "geo" ? dest.source.place.name : hit?.type === "place" ? hit.place.name : hit?.country.name ?? "?";
  const countryName = dest.source.type === "geo" ? dest.source.place.country : hit && hit.type === "place" ? hit.country.name : null;
  const icon = dest.source.type === "geo" ? (dest.source.place.iso2 ? flag(dest.source.place.iso2) : "📍") : hit ? flag(hit.country.iso2) : "📍";
  // photo banner: our curated country photo; for a single place, a live photo of that place (country photo as fallback)
  const countryPhoto = hit ? inspoPhoto(hit.country.id, 1280)?.url ?? null : null;
  const placePhoto = usePhoto({ title: isCountry ? null : name, width: 960 });
  const banner = isCountry ? countryPhoto : placePhoto ?? countryPhoto;
  const days = suggestedDays(dest);
  const totalDays = legs.reduce((s, l) => s + l.days, 0);
  const tiers = dest.source.type === "geo" ? legs[0]?.dailyUsd != null : true;

  // Which place's weather to show (countries: pick among the chosen places)
  const weatherOptions = legs.length ? legs : [];
  const [weatherFor, setWeatherFor] = useState<string | null>(null);
  const shown = weatherOptions.find((l) => l.name === weatherFor) ?? weatherOptions[0];
  const ck = shown ? climateKey(shown.lat, shown.lng) : "";
  const climate = climates[ck];

  const money = (usd: number) => fmtMoney(convertUsd(usd, rate), currency);
  const dailyFor = (tier: BudgetTier) => {
    if (dest.source.type === "geo") return null;
    const t = hit?.type === "place" ? hit.place.dailyUsd ?? hit.country.dailyUsd : hit?.country.dailyUsd;
    return t ? t[BUDGET_STYLES.indexOf(tier)] : null;
  };

  return (
    <motion.section layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
      <header className="relative h-40 bg-surface-2 sm:h-44">
        {banner ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={banner} alt={name} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="sky-hero absolute inset-0" aria-hidden />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#06213f]/85 via-[#06213f]/25 to-transparent" aria-hidden />
        <div className="absolute bottom-0 left-0 right-0 flex items-end gap-3 p-4 sm:p-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-white text-2xl shadow">{icon}</span>
          <div className="min-w-0 text-white">
            <p className="text-xs font-bold uppercase tracking-wider text-sun">Stop {index + 1}</p>
            <h2 className="truncate font-display text-3xl font-semibold leading-tight drop-shadow">{name}</h2>
            {countryName && <p className="text-sm text-white/90">{countryName}</p>}
          </div>
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <button className="grid h-8 w-8 place-items-center rounded-full bg-white/90 text-brand shadow-sm hover:bg-white disabled:opacity-40" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move earlier">↑</button>
          <button className="grid h-8 w-8 place-items-center rounded-full bg-white/90 text-brand shadow-sm hover:bg-white disabled:opacity-40" disabled={index === count - 1} onClick={() => onMove(1)} aria-label="Move later">↓</button>
          <button className="grid h-8 w-8 place-items-center rounded-full bg-white/90 text-brand shadow-sm hover:bg-white hover:text-pin-ink" onClick={onRemove} aria-label="Remove">✕</button>
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* ── how long + budget ── */}
        <div className="min-w-0 space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-brand">🗓 How long?</h3>
            <p className="mt-0.5 text-sm text-muted">
              Most people spend <b className="text-ink">{days.min === days.max ? days.ideal : `${days.min}–${days.max}`} days</b>
              {isCountry && <> · ideal ≈ {days.ideal}</>}
            </p>

            {isCountry && hit?.type === "country" ? (
              <>
                <p className="mt-2 text-xs text-muted">
                  {from ? "In travel order, continuing from your previous stop" : `In travel order, starting near ${startPlaceName(dest) ?? "the main arrival city"}`}
                  {" "}· tick the places you want
                </p>
                <ul className="mt-2 space-y-1.5">
                  {countryPlaces(dest, from).map((p) => (
                    <PlaceRow
                      key={p.name}
                      place={p}
                      number={p.days > 0 ? legs.findIndex((l) => l.name === p.name) + 1 : null}
                      onDays={(v) => onChange(setPlaceDays(dest, p, v))}
                      onRemove={p.extra ? () => onChange({ ...dest, extras: (dest.extras ?? []).filter((e) => e.name !== p.name) }) : undefined}
                    />
                  ))}
                </ul>
                <AddPlace
                  countryName={hit.country.name}
                  iso2={hit.country.iso2}
                  existing={countryPlaces(dest, from).map((p) => p.name.toLowerCase())}
                  onAdd={(e) => onChange({ ...dest, extras: [...(dest.extras ?? []), e] })}
                />
              </>
            ) : (
              <div className="mt-3 flex items-center gap-3">
                <Stepper value={dest.days} onChange={(v) => onChange({ ...dest, days: v })} />
                <span className="text-sm text-muted">days</span>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-brand">💰 Typical daily budget <span className="block font-normal text-muted sm:inline">(per person · stay + food + activities · approx.)</span></h3>
            {tiers ? (
              <div className="mt-2 grid grid-cols-3 gap-1.5 sm:gap-2">
                {BUDGET_STYLES.map((t) => {
                  const perDay = dest.source.type === "geo" ? (t === dest.tier ? legs[0]?.dailyUsd : null) : dailyFor(t);
                  const on = dest.tier === t;
                  return (
                    <button
                      key={t}
                      onClick={() => onChange({ ...dest, tier: t })}
                      className={clsx("min-w-0 rounded-xl border p-2 text-left transition sm:p-2.5", on ? "border-brand bg-brand/5 ring-2 ring-brand/25" : "border-line hover:bg-surface-2")}
                    >
                      <div className="text-lg">{TIER_META[t].emoji}</div>
                      <div className="text-xs text-muted">{TIER_META[t].label}</div>
                      <div className="break-words text-sm font-semibold sm:text-base">{perDay != null ? `${money(perDay)}${t === "luxury" ? "+" : ""}` : "…"}<span className="text-xs font-normal text-muted">/day</span></div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1 text-sm text-muted">No budget data for this place yet. You can set a total budget below.</p>
            )}
            {legs.length > 0 && legs.every((l) => l.dailyUsd != null) && (
              <p className="mt-2 text-sm">
                ≈ <b>{money(legs.reduce((s, l) => s + (l.dailyUsd ?? 0) * l.days, 0))}</b> for {totalDays} day{totalDays === 1 ? "" : "s"}
              </p>
            )}
          </div>
        </div>

        {/* ── weather ── */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-brand">🌦 Weather through the year</h3>
            {weatherOptions.length > 1 && (
              <div className="flex flex-wrap gap-1">
                {weatherOptions.map((l) => (
                  <button
                    key={l.key}
                    onClick={() => setWeatherFor(l.name)}
                    className={clsx("rounded-full px-2.5 py-0.5 text-xs font-medium", shown?.name === l.name ? "bg-ink text-bg" : "bg-surface-2 text-muted")}
                  >
                    {l.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          {weatherOptions.length > 1 || isCountry ? <p className="mb-2 text-xs text-muted">Showing {shown?.name}</p> : <div className="mb-2" />}
          {!shown ? (
            <p className="text-sm text-muted">Pick at least one place to see its weather.</p>
          ) : climate ? (
            <div className="space-y-3">
              <SeasonBoxes climate={climate} />
              <MonthStrip climate={climate} selected={selectedMonths} />
            </div>
          ) : climateErrors[ck] ? (
            <p className="text-sm text-muted">😕 Couldn&apos;t load weather right now.</p>
          ) : (
            <WeatherSkeleton />
          )}
        </div>
      </div>
      {legs[0] && <TopExperiences name={legs[0].name} lat={legs[0].lat} lng={legs[0].lng} currency={currency} />}
    </motion.section>
  );
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex shrink-0 items-center overflow-hidden rounded-full border border-line bg-surface text-sm">
      <button className="px-2.5 py-1 hover:bg-surface-2 disabled:opacity-30" disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label="Fewer days">−</button>
      <span className="w-6 text-center font-semibold">{value}</span>
      <button className="px-2.5 py-1 hover:bg-surface-2 disabled:opacity-30" disabled={value >= 14} onClick={() => onChange(value + 1)} aria-label="More days">+</button>
    </div>
  );
}

function setPlaceDays(dest: Destination, p: CountryPlace, days: number): Destination {
  if (p.extra) return { ...dest, extras: (dest.extras ?? []).map((e) => (e.name === p.name ? { ...e, days } : e)) };
  return { ...dest, picks: { ...dest.picks, [p.name]: days } };
}

function PlaceRow({ place: p, number, onDays, onRemove }: {
  place: CountryPlace;
  number: number | null;
  onDays: (v: number) => void;
  onRemove?: () => void;
}) {
  const on = p.days > 0;
  return (
    <li className={clsx("flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border px-3 py-2 transition", on ? "border-brand/40 bg-brand/5" : "border-line")}>
      <input
        type="checkbox"
        checked={on}
        onChange={() => onDays(on ? 0 : p.suggestedDays)}
        className="h-4 w-4 accent-[var(--brand)]"
        aria-label={`Include ${p.name}`}
      />
      {number ? (
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-on-brand" title={`Stop ${number} of your route`}>
          {number}
        </span>
      ) : null}
      <div className="min-w-0 flex-1 basis-[55%]">
        <div className="font-medium leading-tight">
          {p.name} <span className="text-xs font-normal text-muted">· ~{p.suggestedDays}d</span>
        </div>
        <div className="truncate text-xs text-muted">{p.extra ? "✨ Added by you" : p.blurb}</div>
      </div>
      {on && <Stepper value={p.days} onChange={onDays} />}
      {onRemove && (
        <button onClick={onRemove} className="text-muted hover:text-pin-ink" aria-label={`Remove ${p.name}`}>✕</button>
      )}
    </li>
  );
}

type GeoHit = { id: string; name: string; region: string; lat: number; lng: number };

/** Search for any place inside this country and add it to the card. */
function AddPlace({ countryName, iso2, existing, onAdd }: {
  countryName: string;
  iso2: string;
  existing: string[];
  onAdd: (e: { name: string; lat: number; lng: number; days: number }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GeoHit[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setBusy(true);
    const r = await fetch(`/api/explore/geocode?country=${iso2}&q=${encodeURIComponent(q.trim())}`).then((x) => x.json()).catch(() => ({ results: [] }));
    setResults(r.results ?? []);
    setBusy(false);
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="mt-2 w-full rounded-xl border border-dashed border-line py-2 text-sm text-muted hover:bg-surface-2">
        + Add a place in {countryName} that&apos;s not listed
      </button>
    );
  }
  return (
    <div className="mt-2 rounded-xl border border-line p-2">
      <form onSubmit={search} className="flex gap-2">
        <input autoFocus className="input py-2 text-sm" placeholder={`Town or region in ${countryName}…`} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary px-3" disabled={busy}>{busy ? "…" : "Search"}</button>
        <button type="button" className="px-2 text-muted" onClick={() => { setOpen(false); setResults(null); setQ(""); }} aria-label="Close">✕</button>
      </form>
      {results && (
        <ul className="mt-2 space-y-1">
          {results.length === 0 && <li className="px-2 text-sm text-muted">No places found in {countryName}.</li>}
          {results.map((r) => {
            const dup = existing.includes(r.name.toLowerCase());
            return (
              <li key={r.id}>
                <button
                  disabled={dup}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2 disabled:opacity-50"
                  onClick={() => {
                    onAdd({ name: r.name, lat: r.lat, lng: r.lng, days: 2 });
                    setResults(null);
                    setQ("");
                    setOpen(false);
                  }}
                >
                  <span><b>{r.name}</b>{r.region && <span className="text-muted"> · {r.region}</span>}</span>
                  <span className="text-xs font-semibold text-brand">{dup ? "already listed" : "+ Add"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
