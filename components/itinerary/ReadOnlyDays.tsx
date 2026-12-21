import { outHrefForUrl } from "@/lib/affiliates";
import { costLabel, itemCost } from "@/lib/prices";
import type { ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { DAY_COLORS, SLOT_META, checkedAgo, fmtDuration, formatDay, groupByDay, stopForDay, stopStartDays, themeForDay } from "@/lib/itinerary";

const SLOT_ORDER = { morning: 0, afternoon: 1, evening: 2 } as const;

/** Day-by-day itinerary without editing: used by share links and the PDF/print page. */
export function ReadOnlyDays({ trip, items, stops, showCost = true }: { trip: Pick<TripRow, "days" | "start_date" | "currency" | "day_themes"> & { budget?: number | null }; items: ItineraryItemRow[]; stops: TripStopRow[]; showCost?: boolean }) {
  const byDay = groupByDay(items, trip.days);
  const starts = stopStartDays(stops);
  return (
    <div className="space-y-6">
      {byDay.map((day, d) => {
        const placed = stopForDay(stops, d);
        const color = placed ? DAY_COLORS[starts.findIndex((s) => s.stop.id === placed.stop.id) % DAY_COLORS.length] : DAY_COLORS[d % DAY_COLORS.length];
        const theme = themeForDay(trip, stops, d);
        const sorted = [...day].sort((a, b) => SLOT_ORDER[a.time_slot] - SLOT_ORDER[b.time_slot] || a.sort_order - b.sort_order);
        return (
          <section key={d} className="break-inside-avoid overflow-hidden rounded-[20px] border border-line bg-white print:rounded-none print:border-x-0 print:border-b-0">
            <header className="border-t-[5px] px-5 py-3" style={{ borderTopColor: color, background: `color-mix(in srgb, ${color} 8%, white)` }}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold" style={{ color }}>
                  Day {d + 1}
                  {formatDay(trip.start_date, d) && <span className="ml-2 text-base font-medium text-muted">{formatDay(trip.start_date, d)}</span>}
                </h2>
                {placed && <span className="text-sm font-semibold" style={{ color }}>{placed.stop.flag} {placed.stop.place_name}</span>}
              </div>
              {theme && <p className="text-sm font-medium">{theme.theme}{theme.neighborhood ? ` · 📍 ${theme.neighborhood}` : ""}</p>}
            </header>
            {sorted.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted">Free day 😌</p>
            ) : (
              <ol className="divide-y divide-line">
                {sorted.map((it) => (
                  <li key={it.id} className="flex gap-3 px-5 py-3">
                    <span className="text-2xl leading-none" aria-hidden>{it.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{SLOT_META[it.time_slot].emoji} {SLOT_META[it.time_slot].label}</p>
                      <p className="font-semibold">
                        {it.place_id ? (
                          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(it.title)}&query_place_id=${it.place_id}`} target="_blank" rel="noreferrer" className="hover:underline">
                            {it.title}
                          </a>
                        ) : (
                          it.title
                        )}
                      </p>
                      <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
                        {it.rating != null && <span>⭐ {Number(it.rating).toFixed(1)}{it.review_count ? ` (${it.review_count.toLocaleString("en-GB")})` : ""}</span>}
                        {!!it.duration_min && <span>⏱ {fmtDuration(it.duration_min)}</span>}
                        {showCost && <span>💰 {costLabel(itemCost(it, trip.budget), trip.currency)}</span>}
                        {it.place_id && <span className="font-semibold text-sea">✅ Checked {checkedAgo(it.created_at) ?? "live"}</span>}
                      </p>
                      {it.address && <p className="mt-0.5 text-xs text-muted">📍 {it.address}</p>}
                      {it.why_for_you && <p className="mt-1 text-sm text-ink/85">{it.why_for_you}</p>}
                      {it.booking_url && (
                        <a href={outHrefForUrl("viator", it.booking_url, "/share")} target="_blank" rel="sponsored nofollow noopener" className="mt-1 inline-block text-sm font-semibold text-brand underline underline-offset-2">
                          🎟️ Book on Viator ↗
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        );
      })}
    </div>
  );
}
