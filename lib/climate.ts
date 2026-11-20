/**
 * Climate for any place: 10 years of daily weather from Open-Meteo (free, no key) →
 * monthly averages → season boxes + best months to visit.
 * Everything except `fetchClimate` is a pure function so it can be unit-tested.
 */

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type DailyWeather = { time: string[]; tmax: number[]; tmin: number[]; precip: number[]; snow: number[] };

export type MonthNormal = {
  month: number; // 0 = Jan
  high: number; // avg daily max °C
  low: number; // avg daily min °C
  rainMm: number; // avg monthly total
  rainyDays: number; // avg days with ≥1 mm
  snowDays: number; // avg days with ≥1 cm snowfall
};

export type MonthLabel = { emoji: string; word: string };

export type SeasonBox = {
  months: number[];
  label: string; // "Dec–Feb"
  name: string; // "Winter" / "Dry season"
  emoji: string;
  low: number;
  high: number;
  note: string; // "snowy · ski season"
};

export type ClimateSummary = {
  normals: MonthNormal[];
  tropical: boolean;
  labels: MonthLabel[];
  boxes: SeasonBox[];
  /** Best weather (crowds not considered). */
  best: number[]; // month indices
  bestLabel: string; // "Jun–Sep"
  /** Shoulder: weather still good, but outside peak season → fewer crowds, lower prices. */
  shoulder: number[];
  shoulderLabel: string;
  /** Peak: busiest & priciest months (from the guide). */
  peak: number[];
  peakLabel: string;
};

// ───────────── fetching ─────────────

const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";

export async function fetchDailyWeather(lat: number, lng: number, years = 10): Promise<DailyWeather> {
  const endYear = new Date().getUTCFullYear() - 1;
  const url = new URL(ARCHIVE_URL);
  url.search = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lng.toFixed(3),
    start_date: `${endYear - years + 1}-01-01`,
    end_date: `${endYear}-12-31`,
    daily: "temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum",
    timezone: "auto",
  }).toString();

  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Weather data unavailable (${res.status})`);
  const json = (await res.json()) as {
    daily?: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_sum: number[]; snowfall_sum: number[] };
  };
  const d = json.daily;
  if (!d?.time?.length) throw new Error("No weather data for this place");
  return { time: d.time, tmax: d.temperature_2m_max, tmin: d.temperature_2m_min, precip: d.precipitation_sum, snow: d.snowfall_sum };
}

export async function fetchClimate(lat: number, lng: number, busyMonths: number[] = []): Promise<ClimateSummary> {
  return summarize(monthlyNormals(await fetchDailyWeather(lat, lng)), lat, busyMonths);
}

// ───────────── maths ─────────────

const round1 = (n: number) => Math.round(n * 10) / 10;

export function monthlyNormals(d: DailyWeather): MonthNormal[] {
  const acc = Array.from({ length: 12 }, () => ({ hi: 0, lo: 0, n: 0, rain: 0, rainy: 0, snowy: 0, months: new Set<string>() }));
  d.time.forEach((t, i) => {
    const m = Number(t.slice(5, 7)) - 1;
    const a = acc[m];
    if (d.tmax[i] == null || d.tmin[i] == null) return;
    a.hi += d.tmax[i];
    a.lo += d.tmin[i];
    a.n++;
    const p = d.precip[i] ?? 0;
    a.rain += p;
    if (p >= 1) a.rainy++;
    if ((d.snow[i] ?? 0) >= 1) a.snowy++;
    a.months.add(t.slice(0, 7));
  });
  return acc.map((a, month) => {
    const years = Math.max(1, a.months.size);
    return {
      month,
      high: round1(a.hi / Math.max(1, a.n)),
      low: round1(a.lo / Math.max(1, a.n)),
      rainMm: Math.round(a.rain / years),
      rainyDays: round1(a.rainy / years),
      snowDays: round1(a.snowy / years),
    };
  });
}

/** Tropical = near the equator with little temperature swing through the year. */
export function isTropical(normals: MonthNormal[], lat: number) {
  const highs = normals.map((n) => n.high);
  return Math.abs(lat) < 23.5 && Math.max(...highs) - Math.min(...highs) < 8;
}

const WET_MONTH_MM = 150;

export function labelMonth(n: MonthNormal, tropical: boolean): MonthLabel {
  if (tropical) return n.rainMm >= WET_MONTH_MM ? { emoji: "🌧️", word: "Wet" } : { emoji: "☀️", word: "Dry" };
  if (n.snowDays >= 3 && n.high < 5) return { emoji: "❄️", word: "Snowy" };
  const mean = (n.high + n.low) / 2;
  const base =
    mean < 3 ? { emoji: "❄️", word: "Cold" }
    : mean < 10 ? { emoji: "🧥", word: "Chilly" }
    : mean < 17 ? { emoji: "🌸", word: "Mild" }
    : mean < 24 ? { emoji: "🌤️", word: "Warm" }
    : { emoji: "☀️", word: "Hot" };
  if (isWetMonth(n)) return { emoji: "🌧️", word: `${base.word} & rainy` };
  return base;
}

/** Properly wet: lots of rain days AND real volume (filters out Alpine drizzle days). */
export function isWetMonth(n: MonthNormal) {
  return n.rainyDays >= 15 && n.rainMm >= 110;
}

/** Month range label with wrap-around: [11,0,1] → "Dec–Feb", [5] → "Jun". */
export function monthRange(months: number[]) {
  if (!months.length) return "";
  if (months.length === 1) return MONTHS[months[0]];
  return `${MONTHS[months[0]]}–${MONTHS[months[months.length - 1]]}`;
}

/** Split a set of months into consecutive runs (circular), e.g. {0,1,5,6,11} → [[11,0,1],[5,6]]. */
export function consecutiveRuns(months: number[]): number[][] {
  const set = new Set(months);
  if (set.size === 12) return [[...Array(12).keys()]];
  const runs: number[][] = [];
  // start each run at a month whose predecessor is not in the set
  for (let m = 0; m < 12; m++) {
    if (!set.has(m) || set.has((m + 11) % 12)) continue;
    const run = [m];
    let next = (m + 1) % 12;
    while (set.has(next) && next !== m) {
      run.push(next);
      next = (next + 1) % 12;
    }
    runs.push(run);
  }
  return runs.sort((a, b) => a[0] - b[0]);
}

const NORTH_SEASONS = [
  { name: "Winter", emoji: "❄️", months: [11, 0, 1] },
  { name: "Spring", emoji: "🌸", months: [2, 3, 4] },
  { name: "Summer", emoji: "☀️", months: [5, 6, 7] },
  { name: "Autumn", emoji: "🍂", months: [8, 9, 10] },
];

export function seasonBoxes(normals: MonthNormal[], lat: number, busyMonths: number[] = []): SeasonBox[] {
  const tropical = isTropical(normals, lat);
  const groups: { name: string; emoji: string; months: number[] }[] = tropical
    ? tropicalGroups(normals)
    : NORTH_SEASONS.map((s, i) => ({
        // southern hemisphere: same month blocks, opposite season names
        ...(lat < 0 ? NORTH_SEASONS[(i + 2) % 4] : s),
        months: s.months,
      }));

  return groups.map((g) => {
    const ns = g.months.map((m) => normals[m]);
    const notes: string[] = [];
    const avgSnow = avg(ns.map((n) => n.snowDays));
    const avgRainy = avg(ns.map((n) => n.rainyDays));
    const maxHigh = Math.max(...ns.map((n) => n.high));
    if (avgSnow >= 4) notes.push("snowy");
    if (tropical) notes.push(g.name.startsWith("Wet") ? "heavy showers" : "sunny, low rain");
    else if (ns.filter(isWetMonth).length >= 2) notes.push("often rainy");
    else if (avgRainy >= 11) notes.push("some showers");
    else if (avgRainy <= 6) notes.push("mostly dry");
    if (maxHigh >= 30) notes.push("hot");
    if (g.months.some((m) => busyMonths.includes(m))) notes.push("busiest");
    return {
      months: g.months,
      label: monthRange(g.months),
      name: g.name,
      emoji: g.emoji,
      low: Math.round(Math.min(...ns.map((n) => n.low))),
      high: Math.round(Math.max(...ns.map((n) => n.high))),
      note: notes.join(" · "),
    };
  });
}

function tropicalGroups(normals: MonthNormal[]) {
  const wet = normals.filter((n) => n.rainMm >= WET_MONTH_MM).map((n) => n.month);
  const dry = normals.filter((n) => n.rainMm < WET_MONTH_MM).map((n) => n.month);
  return [
    ...consecutiveRuns(dry).map((months) => ({ name: "Dry season", emoji: "☀️", months })),
    ...consecutiveRuns(wet).map((months) => ({ name: "Wet season", emoji: "🌧️", months })),
  ].sort((a, b) => a.months[0] - b.months[0]);
}

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

/** Score each month for sightseeing comfort; higher is better. */
export function monthScore(n: MonthNormal, busy: boolean, tropical = false) {
  const comfort = -Math.abs(n.high - 24) / 4; // ~24°C afternoon is ideal for walking around
  const rain = tropical ? (n.rainMm >= WET_MONTH_MM ? -1.5 : -n.rainMm / 300) : -n.rainyDays / 6;
  const snow = n.snowDays >= 5 ? -1 : 0;
  return comfort + rain + snow - (busy ? 0.5 : 0);
}

export function bestMonths(normals: MonthNormal[], busyMonths: number[] = [], tropical = false): number[] {
  const scored = normals.map((n) => ({ m: n.month, s: monthScore(n, busyMonths.includes(n.month), tropical) }));
  const top = Math.max(...scored.map((x) => x.s));
  let picked = scored.filter((x) => x.s >= top - 0.8).map((x) => x.m);
  if (picked.length < 2) picked = [...scored].sort((a, b) => b.s - a.s).slice(0, 2).map((x) => x.m);
  if (picked.length > 5) picked = [...scored].sort((a, b) => b.s - a.s).slice(0, 5).map((x) => x.m);
  // Fill a single-month gap (e.g. a busy July between good June and August) if it's still decent.
  const set = new Set(picked);
  for (const { m, s } of scored) {
    if (!set.has(m) && set.has((m + 11) % 12) && set.has((m + 1) % 12) && s >= top - 1.4) set.add(m);
  }
  return [...set].sort((a, b) => a - b);
}

export function bestLabel(months: number[]) {
  return consecutiveRuns(months).map(monthRange).join(", ");
}

/**
 * Shoulder months: not peak, not already "best", but the weather is still decent
 * (within ~1.8 points of the best month). Usually the months either side of peak season.
 */
export function shoulderMonths(normals: MonthNormal[], best: number[], busyMonths: number[], tropical = false): number[] {
  const scores = normals.map((n) => monthScore(n, false, tropical));
  const top = Math.max(...scores);
  return normals
    .map((n) => n.month)
    .filter((m) => !best.includes(m) && !busyMonths.includes(m))
    .filter((m) => scores[m] >= top - 1.8 && !(tropical && normals[m].rainMm >= WET_MONTH_MM))
    .sort((a, b) => scores[b] - scores[a])
    .slice(0, 4)
    .sort((a, b) => a - b);
}

export type MonthKind = "best" | "shoulder" | "peak" | "low";

/** One label per month for the UI. A month can be best AND peak: peak wins for pricing, best for weather. */
export function monthKinds(c: Pick<ClimateSummary, "best" | "shoulder" | "peak">): { weather: MonthKind; crowd: "peak" | "shoulder" | "normal" }[] {
  return [...Array(12).keys()].map((m) => ({
    weather: c.best.includes(m) ? "best" : c.shoulder.includes(m) ? "shoulder" : "low",
    crowd: c.peak.includes(m) ? "peak" : c.shoulder.includes(m) ? "shoulder" : "normal",
  }));
}

export function summarize(normals: MonthNormal[], lat: number, busyMonths: number[] = []): ClimateSummary {
  const tropical = isTropical(normals, lat);
  // Best = weather only; crowds/prices are shown separately as peak & shoulder.
  const best = bestMonths(normals, [], tropical);
  const shoulder = shoulderMonths(normals, best, busyMonths, tropical);
  const peak = [...busyMonths].sort((a, b) => a - b);
  return {
    normals,
    tropical,
    labels: normals.map((n) => labelMonth(n, tropical)),
    boxes: seasonBoxes(normals, lat, busyMonths),
    best,
    bestLabel: bestLabel(best),
    shoulder,
    shoulderLabel: bestLabel(shoulder),
    peak,
    peakLabel: bestLabel(peak),
  };
}

/** Months that are good value for ALL stops: best-or-shoulder weather everywhere and peak nowhere. */
export function sharedValueMonths(summaries: Pick<ClimateSummary, "best" | "shoulder" | "peak">[]): number[] {
  if (!summaries.length) return [];
  return [...Array(12).keys()].filter((m) =>
    summaries.every((s) => (s.best.includes(m) || s.shoulder.includes(m)) && !s.peak.includes(m)),
  );
}

/** Months that are a good time for ALL stops (falls back to the months with the best average score). */
export function sharedBestMonths(summaries: { normals: MonthNormal[]; best: number[] }[], busy: number[][] = []): number[] {
  if (!summaries.length) return [];
  const inAll = [...Array(12).keys()].filter((m) => summaries.every((s) => s.best.includes(m)));
  if (inAll.length) return inAll;
  const avgScore = [...Array(12).keys()].map((m) => ({
    m,
    s: avg(summaries.map((s, i) => monthScore(s.normals[m], (busy[i] ?? []).includes(m), false))),
  }));
  return avgScore.sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.m).sort((a, b) => a - b);
}

/** The first month from now that's a best-weather or shoulder month (shoulder preferred if it comes first). */
export function nextGoodMonth(c: Pick<ClimateSummary, "best" | "shoulder">, from = new Date().getMonth()) {
  for (let k = 1; k <= 12; k++) {
    const m = (from + k) % 12;
    if (c.shoulder.includes(m)) return { month: m, kind: "shoulder" as const };
    if (c.best.includes(m)) return { month: m, kind: "best" as const };
  }
  return null;
}

