"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { MONTHS, sharedBestMonths, sharedValueMonths, bestLabel, type ClimateSummary } from "@/lib/climate";
import { climateKey, newDestination, schedule, totals, tripLegs, warnings, type Destination, type GeoPlace } from "@/lib/explore";
import { flag, getGuide, hitName, searchGuide, type BudgetTier } from "@/lib/guide/search";
import { convertUsd } from "@/lib/fx";
import { CURRENCIES, isCurrency } from "@/lib/currency";
import { DestinationCard } from "./DestinationCard";
import { SkyHero } from "@/components/SkyHero";
import { inspoPhoto } from "@/lib/inspiration";
import { LegRow } from "./LegRow";
import { chosenOption, railPassTips, type Leg as TransportLeg } from "@/lib/transport";
import { fmtDuration, fmtMoney } from "@/lib/itinerary";
import dynamic from "next/dynamic";
import { track } from "@/lib/analytics";

const RouteMap = dynamic(() => import("./RouteMap").then((m) => m.RouteMap), {
  ssr: false,
  loading: () => <div className="h-[320px] animate-pulse rounded-2xl bg-surface-2" />,
});


type GeoResult = GeoPlace & { id: string; region: string };

// Countries only: their cards let people pick the cities inside.
const POPULAR = ["switzerland", "france", "italy", "spain", "portugal", "greece", "uk", "austria", "japan", "thailand", "indonesia", "new-zealand"];

/** A guest's plan, kept in this browser while they sign up (see build() and ?resume=1). */
const GUEST_PLAN_KEY = "bl:guest-plan";
type GuestPlan = { dests: Destination[]; currency: string; startDate: string; budgetOverride: number | null; choices: Record<string, string>; savedAt: number };

export function Explorer({ initialIds, defaultTier, defaultCurrency, signedIn = true }: {
  initialIds: string[];
  defaultTier: BudgetTier;
  defaultCurrency?: string | null;
  signedIn?: boolean;
}) {
  const router = useRouter();
  const [dests, setDests] = useState<Destination[]>(() =>
    initialIds.filter((id) => getGuide(id)).map((id) => newDestination({ type: "guide", id }, defaultTier)),
  );
  const [climates, setClimates] = useState<Record<string, ClimateSummary | undefined>>({});
  const [climateErrors, setClimateErrors] = useState<Record<string, string | undefined>>({});
  const [currency, setCurrency] = useState<string>(isCurrency(defaultCurrency) ? defaultCurrency : "USD");
  const [rate, setRate] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [budgetOverride, setBudgetOverride] = useState<number | null>(null);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState("");
  const [showPopular, setShowPopular] = useState(false);
  // phones: slim summary bar that expands; hidden when the full summary at the page end is on screen
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [endVisible, setEndVisible] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setEndVisible(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  });
  // plan_started: once per visit, as soon as the plan has its first destination (incl. "Plan this trip" from a guide)
  const planStarted = useRef(false);
  useEffect(() => {
    if (planStarted.current || !dests.length) return;
    planStarted.current = true;
    track("plan_started", { destinations: dests.length, signed_in: signedIn });
  }, [dests.length, signedIn]);
  const requested = useRef(new Set<string>());
  const [restored, setRestored] = useState(false);

  // Back from sign-up (?resume=1): bring back the plan the person made as a guest.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("resume") !== "1") return;
    try {
      const plan = JSON.parse(localStorage.getItem(GUEST_PLAN_KEY) ?? "null") as GuestPlan | null;
      if (!plan?.dests?.length || Date.now() - plan.savedAt > 7 * 864e5) return;
      setDests(plan.dests);
      if (isCurrency(plan.currency)) setCurrency(plan.currency);
      setStartDate(plan.startDate ?? "");
      setBudgetOverride(plan.budgetOverride ?? null);
      setChoices(plan.choices ?? {});
      setRestored(true);
      if (signedIn) localStorage.removeItem(GUEST_PLAN_KEY);
    } catch {}
  }, [signedIn]);

  // Account preference wins; otherwise remember the last pick in this browser.
  useEffect(() => {
    if (isCurrency(defaultCurrency)) return;
    try {
      const saved = localStorage.getItem("bl-currency") ?? localStorage.getItem("wl-currency"); // wl- = pre-rename key
      if (isCurrency(saved)) setCurrency(saved);
    } catch {}
  }, [defaultCurrency]);
  useEffect(() => {
    try {
      localStorage.setItem("bl-currency", currency);
    } catch {}
    fetch(`/api/explore/fx?to=${currency}`)
      .then((r) => r.json())
      .then((j) => setRate(j.rate ?? 1))
      .catch(() => setRate(1));
  }, [currency]);

  // Whole trip in travel order: each country's route continues from where the previous one ended.
  const legs = useMemo(() => tripLegs(dests), [dests]);

  // ── journeys between consecutive stops ──
  const pairs = useMemo(
    () => legs.slice(1).map((to, i) => ({ key: `${legs[i].name}>${to.name}`, from: legs[i], to })),
    [legs],
  );
  const [journeys, setJourneys] = useState<Record<string, TransportLeg | undefined>>({});
  const [choices, setChoices] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    for (const p of pairs) {
      if (asked.current.has(p.key)) continue;
      asked.current.add(p.key);
      const q = new URLSearchParams({
        from: p.from.name, flat: String(p.from.lat), flng: String(p.from.lng), fiso: p.from.iso2,
        to: p.to.name, tlat: String(p.to.lat), tlng: String(p.to.lng), tiso: p.to.iso2,
      });
      fetch(`/api/transport/leg?${q}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j?.leg && setJourneys((x) => ({ ...x, [p.key]: j.leg as TransportLeg })))
        .catch(() => undefined);
    }
  }, [pairs]);
  const journeyFor = (key: string) => {
    const j = journeys[key];
    return j && choices[key] ? { ...j, chosen: choices[key] } : j;
  };
  const chosenJourneys = pairs.map((p) => journeyFor(p.key)).filter((j): j is TransportLeg => !!j);
  const transportUsd = chosenJourneys.reduce((sum, j) => {
    const o = chosenOption(j);
    return sum + (o ? (o.costUsd[0] + o.costUsd[1]) / 2 : 0);
  }, 0);
  const travelMin = chosenJourneys.reduce((sum, j) => sum + (chosenOption(j)?.durationMin ?? 0), 0);
  const passTips = railPassTips(chosenJourneys);

  // load weather for every place shown (one request per ~10 km cell)
  useEffect(() => {
    for (const l of legs) {
      const key = climateKey(l.lat, l.lng);
      if (requested.current.has(key)) continue;
      requested.current.add(key);
      fetch(`/api/explore/climate?lat=${l.lat}&lng=${l.lng}&busy=${l.busy.join(",")}`)
        .then(async (r) => {
          const j = await r.json();
          if (!r.ok) throw new Error(j.error ?? "failed");
          setClimates((c) => ({ ...c, [key]: j as ClimateSummary }));
        })
        .catch((e) => setClimateErrors((c) => ({ ...c, [key]: String(e.message ?? e) })));
    }
  }, [legs]);

  const t = totals(legs);
  const estimate = convertUsd(t.usd + transportUsd, rate);
  const money = (usd: number) => fmtMoney(convertUsd(usd, rate), currency);
  const totalBudget = budgetOverride ?? estimate;
  const sched = schedule(legs, startDate || null);
  const warns = warnings(sched, climates);
  const legClimates = legs.map((l) => climates[climateKey(l.lat, l.lng)]).filter((c): c is ClimateSummary => !!c);
  const allLoaded = legClimates.length === legs.length && legs.length > 0;
  const shared = allLoaded ? sharedBestMonths(legClimates, legs.map((l) => l.busy)) : [];
  const sharedValue = allLoaded ? sharedValueMonths(legClimates) : [];
  const addedIds = dests.map((d) => (d.source.type === "guide" ? d.source.id : ""));
  const selectedMonths = [...new Set(sched.flatMap((s) => s.months))];

  function add(d: Destination) {
    setDests((ds) => [...ds, d]);
    setBudgetOverride(null);
  }

  async function build() {
    setError("");
    if (!legs.length) return setError("Add at least one place.");
    if (!signedIn) {
      // Guests: keep the plan in this browser, sign up, then come back to it with one tap.
      try {
        const plan: GuestPlan = { dests, currency, startDate, budgetOverride, choices, savedAt: Date.now() };
        localStorage.setItem(GUEST_PLAN_KEY, JSON.stringify(plan));
      } catch {}
      router.push(`/signup?next=${encodeURIComponent("/explore?resume=1")}`);
      return;
    }
    setBuilding(true);
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    const tierCounts = dests.reduce<Record<string, number>>((acc, d) => ({ ...acc, [d.tier]: (acc[d.tier] ?? 0) + 1 }), {});
    const tier = Object.entries(tierCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? defaultTier;
    const scale = estimate > 0 ? totalBudget / estimate : 1;

    const { data: trip, error: tripErr } = await supabase
      .from("trips")
      .insert({
        user_id: auth.user!.id,
        destination: [...new Set(legs.map((l) => l.name))].join(" → "),
        days: t.days,
        budget: Math.round(totalBudget),
        currency,
        budget_style: tier,
        start_date: startDate || null,
        cover_emoji: legs[0]?.flag ?? "✈️",
        status: "draft",
      })
      .select("id")
      .single();
    if (tripErr || !trip) {
      setBuilding(false);
      return setError(tripErr?.message ?? "Could not create the trip");
    }

    const stops = legs.map((l, i) => ({
      trip_id: trip.id,
      position: i,
      place_name: l.name,
      country_name: l.country,
      country_code: l.iso2,
      flag: l.flag,
      lat: l.lat,
      lng: l.lng,
      days: l.days,
      budget: l.dailyUsd != null ? Math.round(convertUsd(l.dailyUsd * l.days, rate) * scale) : Math.round((totalBudget / Math.max(1, t.days)) * l.days),
      // how the traveller gets INTO this stop (chosen journey option), shown as a transport card on its first day
      arrival: (() => {
        if (i === 0) return null;
        const j = journeyFor(`${legs[i - 1].name}>${l.name}`);
        const o = j && chosenOption(j);
        return o ? { from: legs[i - 1].name, to: l.name, option: { ...o, cost: Math.round(convertUsd((o.costUsd[0] + o.costUsd[1]) / 2, rate)) }, options: j!.options } : null;
      })(),
    }));
    let { error: stopErr } = await supabase.from("trip_stops").insert(stops);
    if (stopErr && /arrival/.test(stopErr.message)) {
      // database update 005 not run yet: save without journeys
      ({ error: stopErr } = await supabase.from("trip_stops").insert(stops.map(({ arrival: _a, ...rest }) => rest))); // eslint-disable-line @typescript-eslint/no-unused-vars
    }
    if (stopErr) {
      setBuilding(false);
      return setError(stopErr.message.includes("trip_stops") ? "Database needs the new update (002_explore_stops.sql). See the setup note." : stopErr.message);
    }
    router.push(`/trips/${trip.id}?generate=1`);
  }

  /** Days, budget, best months, start date, Build — shared by the bar, the phone sheet and the end-of-page card. */
  function summaryBody(where: "bar" | "sheet" | "end") {
    return (
      <>
              <div className="mt-2 grid gap-3 md:grid-cols-[auto_auto_1fr_auto] md:items-end">
                <div>
                  <div className="text-xs text-muted">Total</div>
                  <div className="font-display text-2xl font-semibold text-brand">{t.days} days</div>
                  {pairs.length > 0 && chosenJourneys.length === pairs.length && (
                    <div className="text-[11px] text-muted">🚆 {fmtDuration(travelMin)} travel · ≈ {money(transportUsd)}</div>
                  )}
                </div>
                <div>
                  <div className="text-xs text-muted">Budget per person</div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      className="input w-28 px-2 py-1 font-semibold"
                      value={Math.round(totalBudget)}
                      onChange={(e) => setBudgetOverride(Number(e.target.value) || 0)}
                      aria-label="Total budget"
                    />
                    <select className="input w-20 px-2 py-1" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency">
                      {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  {budgetOverride == null && t.unknownDays === 0 && <div className="text-[11px] text-muted">estimate incl. stays & travel · edit if you like</div>}
                  {t.unknownDays > 0 && <div className="text-[11px] text-muted">{t.unknownDays} day(s) have no price data; adjust</div>}
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-muted">
                    {!allLoaded ? (
                      "Loading best months…"
                    ) : (
                      <>
                        ✨ Best weather for every stop: <b className="text-sea">{bestLabel(shared)}</b>
                        {sharedValue.length > 0 && (
                          <> · 💸 Good value everywhere: <b className="text-ink">{bestLabel(sharedValue)}</b></>
                        )}
                      </>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <label className="text-sm" htmlFor={`start-${where}`}>Start</label>
                    <input id={`start-${where}`} type="date" className="input w-full max-w-44 px-2 py-1" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    {startDate && allLoaded && !warns.some((w) => w.kind === "warn") && <span className="text-sm text-sea">👍 Good timing</span>}
                  </div>
                </div>
                {where !== "sheet" && (
                  <button className="btn-cta py-3" onClick={build} disabled={building}>
                    {building ? "Creating…" : "✨ Build my itinerary"}
                  </button>
                )}
              </div>
              {warns.length > 0 && (
                <ul className="mt-2 max-h-24 space-y-0.5 overflow-auto text-xs">
                  {warns.map((w, i) => (
                    <li
                      key={i}
                      className={w.kind === "warn" ? "text-pin-ink" : w.kind === "value" ? "text-sea" : "text-muted"}
                    >
                      {w.kind === "warn" ? "⚠️" : w.kind === "value" ? "💸" : "👥"} {w.text}
                    </li>
                  ))}
                </ul>
              )}
              {error && <p className="mt-2 text-sm text-pin-ink">{error}</p>}
              {!signedIn && where !== "sheet" && (
                <p className="mt-1 text-[11px] text-muted">Building and saving your trip needs a free account (30 seconds). Your plan comes with you.</p>
              )}
              {startDate && (
                <p className="mt-1 text-[11px] text-muted">
                  {sched.map((s) => `${s.name}: ${s.start?.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}`).join(" · ")}
                  {" · months: "}
                  {selectedMonths.map((m) => MONTHS[m]).join(", ")}
                </p>
              )}
      </>
    );
  }

  return (
    <div className="pb-24 md:pb-48">
      <SkyHero className="z-20 !overflow-visible pb-10 pt-8 sm:pt-10">
        <div className="max-w-2xl">
          <h1 className="font-display text-5xl font-semibold leading-tight text-brand">Where do you dream of going? 🧭</h1>
          <p className="mt-2 text-lg font-medium text-brand">
            Add as many places as you like. See how long people stay, what it costs and when the weather&apos;s best, then build one trip.
          </p>
        </div>
        <SearchBox tier={defaultTier} onAdd={add} addedIds={addedIds} />
        {restored && (
          <p className="mt-3 inline-block rounded-full bg-white/90 px-4 py-1.5 text-sm font-semibold text-brand shadow-sm">
            {signedIn ? "✅ Welcome! Your plan is back. Tap ✨ Build my itinerary to create it." : "✅ Your plan is back."}
          </p>
        )}
      </SkyHero>

      {dests.length > 0 && !showPopular ? (
        <div className="mt-6">
          <button onClick={() => setShowPopular(true)} className="btn-ghost">+ Add another place</button>
        </div>
      ) : (
      <section className="mt-8" aria-labelledby="popular">
        <h2 id="popular" className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">Popular right now · tap to add</h2>
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {POPULAR.map((id) => {
            const h = getGuide(id);
            if (!h) return null;
            const added = addedIds.includes(id);
            const img = inspoPhoto(h.country.id, 500)?.url;
            return (
              <button
                key={id}
                onClick={() =>
                  added
                    ? setDests((ds) => ds.filter((d) => !(d.source.type === "guide" && d.source.id === id)))
                    : add(newDestination({ type: "guide", id }, defaultTier))
                }
                className={clsx(
                  "group relative h-28 w-32 shrink-0 overflow-hidden rounded-[16px] text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
                  added && "ring-4 ring-leaf",
                )}
                aria-pressed={added}
                aria-label={`${added ? "Remove" : "Add"} ${hitName(h)}`}
              >
                {img && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-105" />
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-[#06213f]/85 to-transparent" aria-hidden />
                <span className={clsx("absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full text-xs font-bold shadow", added ? "bg-leaf text-[#06213f]" : "bg-white text-brand")}>
                  {added ? "✓" : "+"}
                </span>
                <span className="absolute bottom-2 left-2 right-2 text-sm font-semibold leading-tight text-white">
                  {flag(h.country.iso2)} {hitName(h)}
                </span>
              </button>
            );
          })}
        </div>
        {dests.length > 0 && (
          <button onClick={() => setShowPopular(false)} className="mt-1 text-sm font-semibold text-muted hover:text-brand">Hide suggestions</button>
        )}
      </section>
      )}

      {dests.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          <div className="text-4xl">🌍</div>
          <p className="mt-2 font-display text-2xl font-semibold text-brand">Your trip starts with one place</p>
          <p className="mt-1 text-sm text-muted">Search above or tap a few popular places. You can add as many as you like.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {dests.map((d, i) => (
            <DestinationCard
              key={d.key}
              dest={d}
              legs={legs.filter((l) => l.destKey === d.key)}
              from={prevPoint(legs, d.key)}
              index={i}
              count={dests.length}
              climates={climates}
              climateErrors={climateErrors}
              currency={currency}
              rate={rate}
              selectedMonths={selectedMonths}
              onChange={(nd) => {
                setDests((ds) => ds.map((x) => (x.key === d.key ? nd : x)));
                setBudgetOverride(null);
              }}
              onMove={(dir) =>
                setDests((ds) => {
                  const next = [...ds];
                  const j = i + dir;
                  [next[i], next[j]] = [next[j], next[i]];
                  return next;
                })
              }
              onRemove={() => setDests((ds) => ds.filter((x) => x.key !== d.key))}
            />
          ))}
        </div>
      )}

      {legs.length > 0 && (
        <section className="card mt-6 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-brand">🗺 Your route</h2>
            <p className="text-sm text-muted">Ordered so you don&apos;t double back. Reorder countries with ↑ ↓ on each card.</p>
          </div>
          {/* phones: one stop under another · larger screens: 1 → 2 → 3 */}
          <ol className="mt-3 flex flex-col text-sm md:flex-row md:flex-wrap md:items-center md:gap-x-1 md:gap-y-2">
            {legs.map((l, i) => (
              <li key={l.key} className="flex flex-col items-start md:flex-row md:items-center md:gap-1">
                {i > 0 && (
                  <>
                    <span className="ml-[21px] h-3 border-l-2 border-dashed border-brand/40 md:hidden" aria-hidden />
                    <span className="hidden px-1 text-muted md:inline" aria-hidden>→</span>
                  </>
                )}
                <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-on-brand">{i + 1}</span>
                  <span className="truncate">{l.flag} {l.name}</span>
                  <span className="shrink-0 text-muted">· {l.days} day{l.days === 1 ? "" : "s"}</span>
                </span>
              </li>
            ))}
          </ol>
          {pairs.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-brand">🚆 Getting between stops</h3>
                <p className="text-xs text-muted">
                  {chosenJourneys.length === pairs.length
                    ? `${fmtDuration(travelMin)} of travel · ≈ ${money(transportUsd)} per person`
                    : "Finding the best ways to travel…"}
                </p>
              </div>
              {pairs.map((p) => (
                <LegRow key={p.key} leg={journeyFor(p.key)} money={money} onChoose={(id) => setChoices((c) => ({ ...c, [p.key]: id }))} />
              ))}
              {passTips.map((tip) => (
                <p key={tip.iso2} className="rounded-[14px] bg-sun-tint px-3 py-2 text-sm">
                  💡 {tip.text}{" "}
                  <a href={tip.url} target="_blank" rel="noreferrer" className="font-medium text-brand underline">More ↗</a>
                </p>
              ))}
            </div>
          )}
          <div className="mt-4">
            <RouteMap
              stops={legs.map((l) => ({ key: l.key, name: l.name, flag: l.flag, days: l.days, lat: l.lat, lng: l.lng }))}
              modes={pairs.map((p) => chosenOptionKind(journeyFor(p.key)))}
            />
          </div>
        </section>
      )}

      {/* ── trip summary ── */}
      {legs.length > 0 && (
        // phones: the full summary sits at the end of the page too
        <div ref={endRef} className="card mt-6 p-4 md:hidden">
          <h2 className="font-display text-2xl font-semibold text-brand">🧳 Your trip</h2>
          <p className="mt-1 truncate text-sm font-medium">{legs.map((l) => `${l.flag} ${l.name} ${l.days}d`).join(" → ")}</p>
          {summaryBody("end")}
        </div>
      )}
      <AnimatePresence>
        {legs.length > 0 && !(endVisible && !summaryOpen) && (
          <motion.div
            initial={{ y: 120 }}
            animate={{ y: 0 }}
            exit={{ y: 120 }}
            className="fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom,0px))] z-40 border-t border-line bg-white/95 shadow-[0_-8px_24px_rgba(11,58,126,0.1)] backdrop-blur md:bottom-0"
          >
            {/* phones: one slim line; tap ▲ for everything */}
            <div className="mx-auto max-w-6xl px-4 py-2 md:hidden">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSummaryOpen((o) => !o)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm"
                  aria-expanded={summaryOpen}
                  aria-label={summaryOpen ? "Hide trip details" : "Show trip details"}
                >
                  <span className="truncate font-semibold text-brand">🗓️ {t.days} days · {fmtMoney(Math.round(totalBudget), currency)}</span>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-2 text-xs text-brand">{summaryOpen ? "▼" : "▲"}</span>
                </button>
                <button className="btn-cta shrink-0 px-4 py-2" onClick={build} disabled={building}>
                  {building ? "Creating…" : "✨ Build"}
                </button>
              </div>
              {summaryOpen && <div className="max-h-[55vh] overflow-y-auto pb-1">{summaryBody("sheet")}</div>}
            </div>
            {/* larger screens: full bar as before */}
            <div className="mx-auto hidden max-w-6xl px-4 py-3 sm:px-6 md:block">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                <span className="truncate font-medium">
                  {legs.map((l) => `${l.flag} ${l.name} ${l.days}d`).join("  →  ")}
                </span>
              </div>
              {summaryBody("bar")}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SearchBox({ tier, onAdd, addedIds }: { tier: BudgetTier; onAdd: (d: Destination) => void; addedIds: string[] }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [geo, setGeo] = useState<GeoResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [toast, setToast] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // "Switzerland, Paris, Italy" → search the last part; earlier parts are added on Enter
  const parts = q.split(/[,;]+/).map((p) => p.trim()).filter(Boolean);
  const current = q.trim().endsWith(",") ? "" : parts[parts.length - 1] ?? "";
  const hits = searchGuide(current, 6);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  function addGuide(id: string, name: string) {
    if (addedIds.includes(id)) return flash(`${name} is already in your trip`);
    onAdd(newDestination({ type: "guide", id }, tier));
    flash(`✓ Added ${name}. Add another?`);
  }

  /** Enter: add every comma-separated name we can match. */
  function addAll() {
    const names = parts.length ? parts : [];
    const added: string[] = [];
    const missed: string[] = [];
    for (const n of names) {
      const h = searchGuide(n, 1)[0];
      if (h && !addedIds.includes(h.id)) {
        onAdd(newDestination({ type: "guide", id: h.id }, tier));
        added.push(hitName(h));
      } else if (!h) missed.push(n);
    }
    setQ(missed.join(", "));
    setGeo(null);
    if (added.length) flash(`✓ Added ${added.join(", ")}${missed.length ? `. Couldn't find ${missed.join(", ")}; try "Search everywhere"` : ""}`);
    else if (missed.length) flash(`Couldn't find ${missed.join(", ")}. Try "Search everywhere"`);
    inputRef.current?.focus();
  }

  async function searchWorld() {
    setSearching(true);
    const r = await fetch(`/api/explore/geocode?q=${encodeURIComponent(current)}`).then((x) => x.json()).catch(() => ({ results: [] }));
    setGeo(r.results ?? []);
    setSearching(false);
  }

  function afterPick() {
    // keep the dropdown open and focus so people can keep adding places
    setQ(parts.slice(0, -1).join(", ") + (parts.length > 1 ? ", " : ""));
    setGeo(null);
    inputRef.current?.focus();
  }

  return (
    <div ref={box} className="relative mt-6 max-w-2xl">
      <input
        ref={inputRef}
        className="input rounded-full border-white py-4 pl-12 text-lg shadow-[0_8px_24px_rgba(11,58,126,0.15)]"
        placeholder="Add places: Switzerland, Paris, Italy…"
        value={q}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setGeo(null);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            addAll();
          }
          if (e.key === "Escape") setOpen(false);
        }}
        aria-label="Search destinations"
      />
      <span className="pointer-events-none absolute left-5 top-[1.9rem] -translate-y-1/2 text-lg">🔎</span>
      <p className="mt-2 text-sm font-medium text-brand">
        Pick as many as you like. Click each one, or type several separated by commas and press Enter.
      </p>
      {toast && <p className="mt-1 inline-block rounded-full bg-white px-3 py-0.5 text-sm font-semibold text-sea">{toast}</p>}

      {open && current.length >= 2 && (
        <div className="absolute inset-x-0 top-[4.25rem] z-30 overflow-hidden rounded-[20px] border border-line bg-surface shadow-lg">
          {hits.map((h) => {
            const added = addedIds.includes(h.id);
            return (
              <button
                key={h.id}
                className={clsx("flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2", added && "opacity-60")}
                onClick={() => {
                  addGuide(h.id, hitName(h));
                  afterPick();
                }}
              >
                <span className="text-xl">{flag(h.country.iso2)}</span>
                <span className="flex-1">
                  <span className="font-medium">{hitName(h)}</span>
                  <span className="text-sm text-muted">
                    {h.type === "country" ? ` · country · ${h.country.highlights.length} top places` : ` · ${h.country.name}`}
                  </span>
                </span>
                <span className={clsx("rounded-full px-2 py-0.5 text-xs font-semibold", added ? "bg-sea/15 text-sea" : "bg-brand/10 text-brand")}>
                  {added ? "✓ Added" : "+ Add"}
                </span>
              </button>
            );
          })}
          {geo === null ? (
            <button className={clsx("w-full px-4 py-2.5 text-left text-sm text-muted hover:bg-surface-2", !hits.length && "font-medium text-ink")} onClick={searchWorld} disabled={searching}>
              {searching ? "Searching…" : `🌐 Search everywhere for "${current}"`}
            </button>
          ) : geo.length === 0 ? (
            <p className="px-4 py-2.5 text-sm text-muted">No places found.</p>
          ) : (
            geo.map((g) => (
              <button
                key={g.id}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2"
                onClick={() => {
                  onAdd(newDestination({ type: "geo", place: g }, tier));
                  flash(`✓ Added ${g.name}. Add another?`);
                  afterPick();
                }}
              >
                <span className="text-xl">{g.iso2 ? flag(g.iso2) : "📍"}</span>
                <span className="flex-1">
                  <span className="font-medium">{g.name}</span>
                  <span className="text-sm text-muted"> · {[g.region, g.country].filter(Boolean).join(", ")}</span>
                </span>
                <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">+ Add</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** The last leg before this destination (where the traveller arrives from). */
function prevPoint(legs: { destKey: string; lat: number; lng: number }[], destKey: string) {
  const i = legs.findIndex((l) => l.destKey === destKey);
  const prev = i > 0 ? legs[i - 1] : null;
  return prev ? { lat: prev.lat, lng: prev.lng } : null;
}

function chosenOptionKind(leg: TransportLeg | undefined) {
  return leg ? chosenOption(leg)?.kind ?? null : null;
}
