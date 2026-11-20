import type { BookingRow, ItineraryItemRow, TripStopRow } from "./schemas";
import { km } from "./route";

/** One fixed locale so server-rendered and browser-rendered dates/money match (avoids hydration mismatches). */
export const LOCALE = "en-GB";

export const SLOT_META = {
  morning: { emoji: "🌅", label: "Morning" },
  afternoon: { emoji: "☀️", label: "Afternoon" },
  evening: { emoji: "🌙", label: "Evening" },
} as const;

/** Day/stop colours: logo-inspired, all readable as text on white (≥ 4.5:1). */
export const DAY_COLORS = ["#0b3a7e", "#b5340b", "#36730d", "#1b6fb8", "#9a5b00", "#7a3fb0", "#c0306f", "#00727a"];

export function dayKey(i: number) {
  return `day-${i}`;
}

/** Items grouped per day, each sorted by sort_order. */
export function groupByDay(items: ItineraryItemRow[], days: number): ItineraryItemRow[][] {
  const out: ItineraryItemRow[][] = Array.from({ length: days }, () => []);
  for (const it of items) if (it.day_index >= 0 && it.day_index < days) out[it.day_index].push(it);
  out.forEach((d) => d.sort((a, b) => a.sort_order - b.sort_order));
  return out;
}

/**
 * Move an item to (toDay, toIndex) and renumber sort_order in every touched day.
 * Returns the new full list and the rows whose day/order changed (to persist).
 */
export function moveItem(
  items: ItineraryItemRow[],
  days: number,
  itemId: string,
  toDay: number,
  toIndex: number,
): { items: ItineraryItemRow[]; changed: ItineraryItemRow[] } {
  const grouped = groupByDay(items, days);
  const fromDay = grouped.findIndex((d) => d.some((i) => i.id === itemId));
  if (fromDay < 0) return { items, changed: [] };
  const fromIndex = grouped[fromDay].findIndex((i) => i.id === itemId);
  const [moving] = grouped[fromDay].splice(fromIndex, 1);
  const clamped = Math.max(0, Math.min(toIndex, grouped[toDay].length));
  grouped[toDay].splice(clamped, 0, { ...moving, day_index: toDay });

  const before = new Map(items.map((i) => [i.id, i]));
  const changed: ItineraryItemRow[] = [];
  const next = grouped.flatMap((d, di) =>
    d.map((it, idx) => {
      const updated = { ...it, day_index: di, sort_order: (idx + 1) * 10 };
      const prev = before.get(it.id)!;
      if (prev.day_index !== updated.day_index || prev.sort_order !== updated.sort_order) changed.push(updated);
      return updated;
    }),
  );
  return { items: next, changed };
}

export function dayDate(startDate: string | null, dayIndex: number): Date | null {
  if (!startDate) return null;
  // Trip days and booking times are both stored as wall-clock time, expressed in UTC.
  const d = new Date(startDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + dayIndex);
  return d;
}

export function formatDay(startDate: string | null, i: number) {
  const d = dayDate(startDate, i);
  return d ? d.toLocaleDateString(LOCALE, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : null;
}

export function dayCost(items: ItineraryItemRow[]) {
  return items.reduce((s, i) => s + (Number(i.est_cost) || 0), 0);
}

export function dayMinutes(items: ItineraryItemRow[]) {
  return items.reduce((s, i) => s + (i.duration_min || 0), 0);
}

/** Bookings that touch a given day (flight departing/arriving, or hotel stay covering it). */
export function bookingsForDay(bookings: BookingRow[], startDate: string | null, dayIndex: number) {
  const d = dayDate(startDate, dayIndex);
  if (!d) return [];
  const dayStart = d.getTime();
  const dayEnd = dayStart + 86_400_000;
  return bookings
    .map((b) => {
      const s = b.start_at ? new Date(b.start_at).getTime() : NaN;
      const e = b.end_at ? new Date(b.end_at).getTime() : s;
      if (isNaN(s)) return null;
      if (b.type === "flight") {
        if (s >= dayStart && s < dayEnd) return { booking: b, kind: "depart" as const };
        if (e >= dayStart && e < dayEnd) return { booking: b, kind: "arrive" as const };
        return null;
      }
      if (s >= dayStart && s < dayEnd) return { booking: b, kind: "checkin" as const };
      if (e >= dayStart && e < dayEnd) return { booking: b, kind: "checkout" as const };
      if (s < dayStart && e >= dayEnd) return { booking: b, kind: "staying" as const };
      return null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
}

export function fmtMoney(n: number, currency: string) {
  try {
    return new Intl.NumberFormat(LOCALE, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${Math.round(n)} ${currency}`;
  }
}

export function fmtDuration(min: number) {
  if (!min) return "";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`;
}

/** Normalise a booking datetime to wall-clock-as-UTC ("2026-03-04T14:30" or "...+01:00" → "2026-03-04T14:30:00Z"). */
export function toWallClockUtc(v: string): string | null {
  const m = v?.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  return `${m[1]}T${m[2] ?? "00:00"}:${m[3] ?? "00"}Z`;
}

/** First day index of each stop (stops laid out back-to-back by position). */
export function stopStartDays(stops: TripStopRow[]) {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  let day = 0;
  return sorted.map((s) => {
    const start = day;
    day += s.days;
    return { stop: s, start, end: day - 1 };
  });
}

/** Which stop a trip day belongs to (null for trips without stops). */
export function stopForDay(stops: TripStopRow[], dayIndex: number) {
  return stopStartDays(stops).find((x) => dayIndex >= x.start && dayIndex <= x.end) ?? null;
}

/** Share of a stop's all-in budget available for food + activities (the rest is the stay). */
export const FOOD_ACTIVITY_SHARE = 0.55;

/** Day title: from the stop that owns the day (multi-stop trips), else the trip-level list (older trips). */
export function themeForDay(trip: { day_themes?: { day_index: number; theme: string; neighborhood: string }[] }, stops: TripStopRow[], day: number) {
  const placed = stopForDay(stops, day);
  return (
    placed?.stop.day_themes?.find((t) => t.day_index === day) ??
    trip.day_themes?.find((t) => t.day_index === day) ??
    null
  );
}

/** Run async jobs with at most `limit` in flight; results keep input order. */
export async function runPool<T, R>(items: T[], limit: number, job: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await job(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** "Switzerland, France & Italy · Jun 2027" from the stops' countries and the start date. */
export function defaultTripTitle(
  trip: { destination: string; start_date: string | null },
  stops: { country_name: string | null; place_name: string; position: number }[],
) {
  const places = [...stops]
    .sort((a, b) => a.position - b.position)
    .map((s) => s.country_name || s.place_name)
    .filter((v, i, arr) => v && arr.indexOf(v) === i);
  const names = places.length ? places : [trip.destination];
  const where =
    names.length === 1 ? names[0] : names.length <= 3 ? `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}` : `${names.slice(0, 2).join(", ")} +${names.length - 2} more`;
  const when = trip.start_date
    ? new Date(`${trip.start_date}T00:00:00Z`).toLocaleDateString(LOCALE, { month: "short", year: "numeric", timeZone: "UTC" })
    : null;
  return when ? `${where} · ${when}` : where;
}

/** Upcoming / In progress / Past from start date + length (null if no date). */
export function tripPhase(startDate: string | null, days: number, today = new Date()) {
  if (!startDate) return null;
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  const end = start + days * 86_400_000;
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return now < start ? "upcoming" : now < end ? "in-progress" : "past";
}

// ───────── "every place checked" ─────────

/** "today" · "yesterday" · "3 days ago" · "2 weeks ago" · "Mar 2026" */
export function checkedAgo(iso: string | null | undefined, now = new Date()) {
  if (!iso) return null;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return null;
  const days = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return t.toLocaleDateString(LOCALE, { month: "short", year: "numeric", timeZone: "UTC" });
}

/** Places that came from live data (have a Google place id) vs the traveller's own additions. */
export function checkedCount(items: Pick<ItineraryItemRow, "place_id" | "category">[]) {
  const real = items.filter((i) => i.category !== "transport" && i.category !== "tour");
  return { checked: real.filter((i) => !!i.place_id).length, own: real.filter((i) => !i.place_id).length };
}

// ───────── pace meter ─────────

export type PaceLevel = "easy" | "balanced" | "packed";
export const PACE_META: Record<PaceLevel, { emoji: string; label: string }> = {
  easy: { emoji: "😌", label: "Easy" },
  balanced: { emoji: "🙂", label: "Balanced" },
  packed: { emoji: "🥵", label: "Packed" },
};

/** Default activity length when a card has none. */
const DEFAULT_MIN = 75;

/**
 * How full a day feels: number of stops, hours of activities and km covered between them,
 * judged against the traveller's preferred pace ("slow" → feels packed sooner, "packed" → later).
 */
export function dayPace(
  items: Pick<ItineraryItemRow, "category" | "duration_min" | "lat" | "lng" | "sort_order">[],
  pref: "slow" | "balanced" | "packed" = "balanced",
) {
  const acts = items.filter((i) => i.category !== "transport").sort((a, b) => a.sort_order - b.sort_order);
  const transportMin = items.filter((i) => i.category === "transport").reduce((s, i) => s + (i.duration_min ?? 0), 0);
  const hours = (acts.reduce((s, i) => s + (i.duration_min || DEFAULT_MIN), 0) + transportMin) / 60;
  const pts = acts.filter((i) => i.lat != null && i.lng != null) as { lat: number; lng: number }[];
  let dist = 0;
  for (let k = 1; k < pts.length; k++) dist += km(pts[k - 1], pts[k]);
  // score: ~1 point per stop, per 1.5 h and per 4 km
  const score = acts.length + hours / 1.5 + dist / 4;
  const shift = pref === "slow" ? -1.5 : pref === "packed" ? 2 : 0;
  const level: PaceLevel = score <= 5.5 + shift ? "easy" : score <= 9.5 + shift ? "balanced" : "packed";
  return { level, stops: acts.length, hours: Math.round(hours * 10) / 10, km: Math.round(dist * 10) / 10, score };
}

/**
 * For a packed day: the longest movable (unlocked, non-transport) card and the lightest other day of the
 * same stop to move it to. Null when nothing sensible can move.
 */
export function lightenSuggestion<T extends Pick<ItineraryItemRow, "id" | "title" | "category" | "duration_min" | "locked" | "day_index" | "lat" | "lng" | "sort_order">>(
  day: number,
  byDay: T[][],
  sameStopDays: number[],
  pref: "slow" | "balanced" | "packed" = "balanced",
) {
  const movable = byDay[day].filter((i) => !i.locked && i.category !== "transport");
  if (movable.length < 2) return null;
  const item = [...movable].sort((a, b) => (b.duration_min || DEFAULT_MIN) - (a.duration_min || DEFAULT_MIN))[0];
  const targets = sameStopDays.filter((d) => d !== day && byDay[d]);
  if (!targets.length) return null;
  const to = [...targets].sort((a, b) => dayPace(byDay[a], pref).score - dayPace(byDay[b], pref).score)[0];
  if (dayPace(byDay[to], pref).level === "packed") return null;
  return { item, to };
}
