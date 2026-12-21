"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import type { BookingRow, ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { costTotal, totalLabel } from "@/lib/prices";
import { DAY_COLORS, SLOT_META, bookingsForDay, formatDay, groupByDay, themeForDay } from "@/lib/itinerary";
import { LEG_LEGEND, bestDirectionsMode, dayRoute, directionsUrl, legStyle } from "@/lib/map";
import { BookingChip } from "./BookingChip";
import { stopInfo } from "./Board";
import type { Hotel } from "./TripMap";
import { useFullscreen } from "@/lib/useFullscreen";

const TripMap = dynamic(() => import("./TripMap").then((m) => m.TripMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-[300px] animate-pulse rounded-3xl bg-surface-2" />,
});

export function AtAGlance({ trip, items, bookings, stops = [] }: { trip: TripRow; items: ItineraryItemRow[]; bookings: BookingRow[]; stops?: TripStopRow[] }) {
  const multiStop = stops.length > 1;
  const [day, setDay] = useState<number | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const grouped = groupByDay(items, trip.days);
  const listRefs = useRef(new Map<number, HTMLDivElement>());
  const hotels = useHotels(bookings);

  // the hotel for the selected day (staying / checking in that day), else the first known one
  const hotelForDay = (d: number | null): Hotel | null => {
    if (!hotels.length) return null;
    if (d == null) return hotels[0]?.hotel ?? null;
    const hit = bookingsForDay(bookings, trip.start_date, d).find((b) => b.booking.type === "hotel" && b.kind !== "checkout");
    return (hit && hotels.find((h) => h.id === hit.booking.id)?.hotel) ?? hotels[0]?.hotel ?? null;
  };
  const hotel = hotelForDay(day);

  const dayItems = day == null ? [] : (grouped[day] ?? []).filter((i) => i.category !== "transport");
  const route = dayRoute(dayItems);
  const dirPoints = [...(hotel ? [hotel] : []), ...route.map((r) => ({ lat: r.item.lat!, lng: r.item.lng! })), ...(hotel ? [hotel] : [])];
  const dirUrl = day == null ? null : directionsUrl(dirPoints, bestDirectionsMode(route));
  const usedLegKinds = LEG_LEGEND.filter((l) => stops.some((s) => s.arrival?.option.kind === l.kind || (l.kind === "train" && s.arrival?.option.kind === "highspeed")));

  function pickDay(d: number | null) {
    setDay(d);
    if (d != null) listRefs.current.get(d)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const chips: { label: string; value: number | null }[] = [
    { label: multiStop ? "🗺 Whole trip" : "🗺 All days", value: null },
    ...grouped.map((_, d) => ({ label: `Day ${d + 1}`, value: d })),
  ];

  const fs = useFullscreen<HTMLDivElement>();

  return (
    // Full-bleed: this tab uses the whole screen width so the map can be big.
    <div className="relative ml-[calc(50%-50vw)] mr-[calc(50%-50vw)] px-4 sm:px-6">
      <div className="mx-auto grid max-w-[2200px] gap-4 md:h-[calc(100dvh-5.5rem)] md:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]">
        {/* ── map (top on phones, right on larger screens) ── */}
        <div
          ref={fs.ref}
          className={clsx(
            "relative order-first md:order-last md:h-full",
            expanded ? "h-[85dvh]" : "h-[60dvh]",
            fs.active && "bg-bg p-2",
          )}
        >
          <TripMap
            items={items}
            stops={stops}
            day={day}
            currency={trip.currency}
            budget={trip.budget}
            hotel={hotel}
            hoveredId={hovered}
            onSelectDay={pickDay}
            onPickItem={(it) => pickDay(it.day_index)}
          />

          {/* day chips float on the map */}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex">
            <div className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface/90 p-1 shadow-md backdrop-blur">
              {chips.map((c) => {
                const on = day === c.value;
                const color = c.value == null ? undefined : stopInfo(stops, c.value)?.color ?? DAY_COLORS[c.value % DAY_COLORS.length];
                return (
                  <button
                    key={c.label}
                    onClick={() => pickDay(c.value)}
                    className={clsx("shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition", on ? "text-white" : "text-muted hover:text-ink")}
                    style={on ? { background: color ?? "var(--ink)" } : undefined}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* legend + actions float at the bottom */}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2">
            <div className="pointer-events-auto max-w-[70%] rounded-xl bg-surface/90 px-2.5 py-1.5 text-[11px] font-medium shadow-sm backdrop-blur">
              {day == null ? (
                multiStop && usedLegKinds.length ? (
                  <span className="flex flex-wrap gap-2">
                    {usedLegKinds.map((l) => (
                      <span key={l.kind} className="flex items-center gap-1">
                        <i className="inline-block h-1 w-4 rounded" style={{ background: legStyle(l.kind).color }} />
                        {l.label}
                      </span>
                    ))}
                  </span>
                ) : multiStop ? (
                  "Numbered stops in travel order · tap one to see its days"
                ) : (
                  "Every place, coloured by day · pick a day to see its route"
                )
              ) : route.length ? (
                <>Day {day + 1}: {route.length} stop{route.length > 1 ? "s" : ""} in visiting order{hotel ? " · from your hotel" : ""}</>
              ) : (
                <>Nothing with a location on Day {day + 1} yet</>
              )}
            </div>
            <div className="pointer-events-auto flex gap-1.5">
              {dirUrl && (
                <a href={dirUrl} target="_blank" rel="noreferrer" className="btn-primary px-3 py-1.5 text-xs shadow-md">
                  🧭 Directions ↗
                </a>
              )}
              {fs.supported && (
                <button className="btn-ghost px-3 py-1.5 text-xs shadow-md" onClick={fs.toggle} title={fs.active ? "Exit full screen (Esc)" : "Full screen"}>
                  {fs.active ? "✕ Exit" : "⛶"}
                </button>
              )}
              <button className="btn-ghost px-3 py-1.5 text-xs shadow-md md:hidden" onClick={() => setExpanded((e) => !e)}>
                {expanded ? "Smaller" : "Bigger"}
              </button>
            </div>
          </div>
        </div>

        {/* ── compact day cards ── */}
        <div className="space-y-1.5 md:h-full md:overflow-y-auto md:pr-1">
          {grouped.map((its, d) => {
            const stop = stopInfo(stops, d);
            const color = stop?.color ?? DAY_COLORS[d % DAY_COLORS.length];
            const theme = themeForDay(trip, stops, d);
            const bks = bookingsForDay(bookings, trip.start_date, d);
            const journey = its.find((i) => i.category === "transport");
            const places = its.filter((i) => i.category !== "transport");
            const selected = day === d;
            const date = formatDay(trip.start_date, d);
            return (
              <div
                key={d}
                ref={(node) => {
                  if (node) listRefs.current.set(d, node);
                }}
              >
                {stop?.first && (
                  <h3 className="mb-1 mt-3 flex items-center gap-2 px-1 text-sm font-semibold first:mt-0" style={{ color }}>
                    <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                    {stop.label} <span className="font-normal text-muted">· {stop.stopDays} day{stop.stopDays > 1 ? "s" : ""}</span>
                  </h3>
                )}
                <button
                  onClick={() => pickDay(selected ? null : d)}
                  className={clsx("card w-full px-3 py-2 text-left transition hover:shadow-md", selected && "ring-2")}
                  style={selected ? ({ "--tw-ring-color": color } as React.CSSProperties) : undefined}
                  aria-expanded={selected}
                >
                  {/* line 1: number · theme · cost */}
                  <div className="flex items-center gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: color }}>{d + 1}</span>
                    <p className="min-w-0 flex-1 truncate text-sm font-semibold">{theme?.theme ?? `Day ${d + 1}`}</p>
                    <span className="shrink-0 text-xs text-muted">{totalLabel(costTotal(its, trip.budget), trip.currency)}</span>
                  </div>
                  {/* line 2: weekday · emojis by time of day */}
                  <div className="mt-1 flex items-center gap-2 pl-8 text-xs text-muted">
                    {date && <span className="shrink-0">{date.split(" ")[0].replace(",", "")}</span>}
                    <span className="flex min-w-0 flex-wrap gap-x-2">
                      {(["morning", "afternoon", "evening"] as const).map((slot) => {
                        const sl = places.filter((i) => i.time_slot === slot);
                        if (!sl.length) return null;
                        return (
                          <span key={slot} className="whitespace-nowrap">
                            {SLOT_META[slot].emoji}
                            {sl.map((i) => (
                              <span key={i.id} title={i.title} className="text-sm" onMouseEnter={() => setHovered(i.id)} onMouseLeave={() => setHovered(null)}>
                                {i.emoji}
                              </span>
                            ))}
                          </span>
                        );
                      })}
                      {its.length === 0 && <span>😌 Free day</span>}
                    </span>
                  </div>
                  {bks.length > 0 && <div className="mt-1 flex flex-wrap gap-1 pl-8">{bks.map((b) => <BookingChip key={b.booking.id + b.kind} {...b} />)}</div>}

                  {/* expanded: journey + numbered stops matching the map */}
                  {selected && (
                    <div className="mt-2 space-y-1 border-t border-line pl-8 pt-2 text-xs">
                      {journey && <p className="truncate font-medium text-sky">{journey.emoji} {journey.title}</p>}
                      {dayRoute(places).map((r) => (
                        <p key={r.item.id} className="flex items-center gap-1.5" onMouseEnter={() => setHovered(r.item.id)} onMouseLeave={() => setHovered(null)}>
                          {r.hintFromPrev && <span className="shrink-0 text-muted">{r.hintFromPrev.emoji}{r.hintFromPrev.minutes}′</span>}
                          <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: color }}>{r.n}</span>
                          <span className="truncate">{r.item.title}</span>
                        </p>
                      ))}
                      {places.some((i) => i.lat == null) && (
                        <p className="text-muted">+ {places.filter((i) => i.lat == null).map((i) => i.title).join(", ")} (no map location)</p>
                      )}
                    </div>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Find hotel coordinates from the booking addresses (via the cached place search). */
function useHotels(bookings: BookingRow[]) {
  const [hotels, setHotels] = useState<{ id: string; hotel: Hotel }[]>([]);
  const key = bookings.filter((b) => b.type === "hotel" && (b.address || b.provider)).map((b) => b.id).join(",");
  useEffect(() => {
    let alive = true;
    const list = bookings.filter((b) => b.type === "hotel" && (b.address || b.provider));
    Promise.all(
      list.map(async (b) => {
        const q = [b.provider, b.address].filter(Boolean).join(", ");
        const r = await fetch(`/api/places/search?q=${encodeURIComponent(q)}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
        const hit = r?.results?.[0];
        return hit?.lat != null ? { id: b.id, hotel: { name: b.provider ?? "Your hotel", lat: hit.lat, lng: hit.lng } } : null;
      }),
    ).then((res) => alive && setHotels(res.filter((x): x is { id: string; hotel: Hotel } => !!x)));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return hotels;
}
