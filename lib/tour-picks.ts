/**
 * Picks the Viator tours that really fit a traveller and finds them a day in the itinerary.
 * Pure (no network), so it's unit-tested and runs the same whether the AI or the rules engine planned the days.
 */
import { dayPace, fmtMoney } from "./itinerary";
import type { TIME_SLOTS } from "./schemas";
import type { Experience } from "./viator";

type Slot = (typeof TIME_SLOTS)[number];
const MIN_REVIEWS = 20;

/** Words in a tour's title or blurb that show it suits each kind of traveller. */
export const VIBE_WORDS: Record<string, string[]> = {
  foodie: ["food", "tasting", "cooking", "culinary", "wine", "cheese", "chocolate", "market", "dinner", "street food", "sushi", "ramen", "sake", "tea", "gyoza", "izakaya", "bento", "pasta", "pizza", "gelato", "tapas", "paella", "brewery", "beer", "coffee", "dumpling", "noodle", "curry", "spice", "olive oil", "truffle"],
  adventure: ["hike", "hiking", "trek", "trekking", "kayak", "paraglid", "rafting", "canyon", "bike", "cycling", "climb", "ski", "zipline", "atv", "dive", "diving", "snorkel", "surf", "kart", "volcano", "jeep", "quad", "bungee", "skydiv", "sandboard", "via ferrata"],
  culture: ["museum", "history", "historic", "walking tour", "old town", "palace", "castle", "temple", "shrine", "cathedral", "art", "samurai", "ikebana", "kimono", "geisha", "heritage", "traditional", "craft", "calligraphy", "ruins", "monastery", "mosque", "flamenco"],
  nature: ["lake", "glacier", "national park", "mountain", "waterfall", "wildlife", "safari", "scenic", "cruise", "gardens", "forest", "bamboo", "river", "hot spring", "onsen", "rice terrace", "volcano", "island", "whale", "dolphin", "fjord", "cave"],
  relax: ["spa", "thermal", "cruise", "sunset", "boat", "beach", "wellness", "onsen", "hot spring", "massage", "yoga", "tea ceremony", "sailing"],
  nightlife: ["night", "pub", "bar", "cocktail", "nightlife", "evening", "neon", "izakaya", "sake", "clubbing"],
};
const LONG_MIN = 300; // 5 h+ = a day tour that takes over the morning
const ARRIVAL_MAX_MIN = 180;

const VIBE_LABEL: Record<string, string> = {
  foodie: "you love food",
  adventure: "you love adventure",
  culture: "you love culture & history",
  nature: "you love nature",
  relax: "you like to slow down",
  nightlife: "you love a night out",
};

/** Which of our activity categories a tour of each vibe can stand in for. */
const SIMILAR: Record<string, string[]> = {
  foodie: ["food", "café", "market", "bar"],
  culture: ["museum", "landmark", "art", "sight"],
  nature: ["nature", "viewpoint", "beach", "wildlife"],
  adventure: ["adventure", "nature", "viewpoint"],
  relax: ["wellness", "beach", "viewpoint"],
  nightlife: ["bar", "nightlife"],
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Word match from the start of a word; short words must be whole words (so "tea" isn't found in "team"). */
const hasWord = (text: string, w: string) => {
  const n = norm(w);
  return new RegExp(`(^|[^a-z])${escape(n)}${n.length <= 4 ? "s?([^a-z]|$)" : ""}`, "i").test(text);
};

export type TourProfile = {
  traveler_types?: string[];
  interests?: string[];
  pace?: "slow" | "balanced" | "packed";
  budget_style?: string | null;
};

/** shoestring/backpacker → low, mid/comfortable → mid, luxury → high. */
export function budgetLevel(style?: string | null): "low" | "mid" | "high" {
  if (style === "luxury") return "high";
  if (style === "shoestring" || style === "backpacker") return "low";
  return "mid";
}

export type TourFit = { exp: Experience; vibe: string | null; label: string; key: string; score: number };

/**
 * A booked tour is usually the main thing that day (often with lunch), so it may cost up to 0.6× (shoestring)
 * or 1.5× (mid) the day's food-and-activity budget; luxury has no cap.
 * Tours that fit this traveller, best first. Each must match at least one of their vibes or interests,
 * be well reviewed, fit their budget style and pace, not be in the trip already, and not be a day trip
 * to another stop of the same trip.
 */
export function fitTours(
  tours: Experience[],
  profile: TourProfile,
  opts: { perDayBudget?: number | null; currency?: string; already?: string[]; otherStopNames?: string[]; stopName?: string } = {},
): TourFit[] {
  const level = budgetLevel(profile.budget_style);
  const cap = opts.perDayBudget && opts.perDayBudget > 0 ? (level === "low" ? 0.6 : level === "mid" ? 1.5 : Infinity) * opts.perDayBudget : Infinity;
  const already = (opts.already ?? []).filter(Boolean);
  const own = norm(opts.stopName ?? "");
  const others = (opts.otherStopNames ?? []).map(norm).filter((n) => n.length >= 4 && n !== own);
  const interests = (profile.interests ?? []).map((i) => i.replace(/\s*\(.*\)\s*$/, "").trim()).filter((i) => i.length >= 3);

  const out: TourFit[] = [];
  for (const exp of tours) {
    if (exp.reviews < MIN_REVIEWS || exp.rating < 4) continue;
    if (already.some((a) => a === exp.url || a.includes(exp.code))) continue;
    if (profile.pace === "slow" && (exp.durationMin ?? 0) > LONG_MIN) continue;
    if (exp.fromPrice != null && (!opts.currency || exp.currency === opts.currency) && exp.fromPrice > cap) continue;
    const text = norm(`${exp.title} ${exp.blurb}`);
    if (others.some((o) => text.includes(o))) continue;

    let vibe: string | null = null;
    let key = "";
    let fit = 0;
    for (const t of profile.traveler_types ?? []) {
      const hit = (VIBE_WORDS[t] ?? []).filter((w) => hasWord(text, w));
      if (hit.length) {
        fit += Math.min(hit.length, 2);
        if (!vibe) [vibe, key] = [t, hit[0]];
      }
    }
    const interest = interests.find((i) => hasWord(text, i));
    if (interest) fit += 1;
    if (!fit) continue;

    const label = vibe ? VIBE_LABEL[vibe] ?? `you love ${vibe}` : `you're into ${interest}`;
    const score = fit * 2 + exp.rating * Math.log10(10 + exp.reviews) + (level === "high" && exp.private ? 1 : 0);
    out.push({ exp, vibe, label, key: key || norm(interest ?? ""), score });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function reasonFor(f: Pick<TourFit, "exp" | "label">) {
  const price = f.exp.fromPrice != null ? `from ${fmtMoney(f.exp.fromPrice, f.exp.currency)}` : null;
  return [`✨ Picked for you: ${f.label}`, price, f.exp.freeCancellation ? "free cancellation" : null].filter(Boolean).join(" · ");
}

/** A planned card, as the generator builds it (only the fields the picker needs). */
export type PlanRow = {
  day_index: number;
  sort_order: number;
  time_slot: Slot;
  category: string | null;
  review_count: number | null;
  duration_min: number | null;
  lat: number | null;
  lng: number | null;
  locked?: boolean;
  movable?: boolean; // new from this build and not a journey card: the picker may replace it
};

export type TourPick = { fit: TourFit; day: number; slot: Slot; sort_order: number; replaces: number[]; reason: string };

/**
 * Up to 1 tour per stop (2 for 4+ day stops, never more than 1 for a slow pace), each on its own day:
 * the day whose theme matches best, else the lightest. Makes room so the day doesn't overflow:
 * a 5 h+ tour takes the morning and sends the two weakest cards back to ideas; a shorter one replaces
 * the most similar card (or the weakest one, if the day would otherwise be packed).
 * `replaces` are indexes into `rows`.
 */
export function pickTours(o: {
  fits: TourFit[];
  rows: PlanRow[];
  days: number[];
  themes?: { day_index: number; theme: string; neighborhood: string }[];
  arrivalDay?: number | null;
  pace?: "slow" | "balanced" | "packed";
}): TourPick[] {
  const max = o.pace === "slow" ? 1 : o.days.length >= 4 ? 2 : 1;
  const picks: TourPick[] = [];
  const usedDays = new Set<number>();
  const usedKeys = new Set<string>();
  const removed = new Set<number>();

  for (const fit of o.fits) {
    if (picks.length >= max) break;
    if (fit.key && usedKeys.has(fit.key)) continue;
    const dur = fit.exp.durationMin ?? 120;
    const long = dur >= LONG_MIN;
    const words = norm(fit.exp.title).split(/[^a-z]+/).filter((w) => w.length >= 5);

    const options = o.days
      .filter((d) => !usedDays.has(d) && !(d === o.arrivalDay && dur > ARRIVAL_MAX_MIN))
      .map((d) => {
        const t = o.themes?.find((x) => x.day_index === d);
        const themeText = norm(`${t?.theme ?? ""} ${t?.neighborhood ?? ""}`);
        const match = words.filter((w) => themeText.includes(w)).length + (fit.key && themeText.includes(norm(fit.key)) ? 2 : 0);
        return { d, match, load: dayPace(o.rows.filter((r, i) => r.day_index === d && !removed.has(i)), o.pace).score };
      })
      .sort((a, b) => b.match - a.match || a.load - b.load);
    const day = options[0]?.d;
    if (day == null) continue;

    const idx = o.rows.map((r, i) => ({ r, i })).filter(({ r, i }) => r.day_index === day && !removed.has(i));
    const movable = idx.filter(({ r }) => r.movable && !r.locked).sort((a, b) => (a.r.review_count ?? 0) - (b.r.review_count ?? 0));
    let replaces: number[] = [];
    let slot: Slot = long ? "morning" : "afternoon";
    let sort_order: number;

    if (long) {
      replaces = movable.slice(0, Math.min(2, Math.max(0, movable.length - 1))).map((x) => x.i);
    } else {
      const like = movable.find(({ r }) => (SIMILAR[fit.vibe ?? ""] ?? []).includes(r.category ?? ""));
      if (like) replaces = [like.i];
      else {
        const withTour = [...idx.map((x) => x.r), { category: "tour", duration_min: dur, lat: null, lng: null, sort_order: 0 }];
        if (dayPace(withTour, o.pace).level === "packed" && movable.length > 1) replaces = [movable[0].i];
      }
      if (replaces.length) slot = o.rows[replaces[0]].time_slot;
    }

    if (!long && replaces.length) sort_order = o.rows[replaces[0]].sort_order;
    else {
      const order: Slot[] = ["morning", "afternoon", "evening"];
      const rest = idx.filter(({ i }) => !replaces.includes(i)).map((x) => x.r);
      const before = rest.filter((r) => order.indexOf(r.time_slot) <= order.indexOf(slot)).map((r) => r.sort_order);
      const after = rest.filter((r) => order.indexOf(r.time_slot) > order.indexOf(slot)).map((r) => r.sort_order);
      if (slot === "morning") {
        const first = Math.min(...rest.map((r) => r.sort_order), Infinity);
        sort_order = first === Infinity ? 10 : first - 5;
      } else if (before.length) sort_order = Math.max(...before) + 5;
      else if (after.length) sort_order = Math.min(...after) - 5;
      else sort_order = 10;
    }

    replaces.forEach((i) => removed.add(i));
    usedDays.add(day);
    if (fit.key) usedKeys.add(fit.key);
    picks.push({ fit, day, slot, sort_order, replaces, reason: reasonFor(fit) });
  }
  return picks;
}

/** The itinerary_items row for a tour (same shape whether picked for you or added by hand). */
export function tourRow(
  exp: Experience,
  at: { trip_id: string; stop_id: string | null; day_index: number; sort_order: number; time_slot: Slot; tripCurrency: string; why?: string },
) {
  const price = exp.fromPrice != null ? `from ${fmtMoney(exp.fromPrice, exp.currency)}` : null;
  return {
    trip_id: at.trip_id,
    stop_id: at.stop_id,
    day_index: at.day_index,
    sort_order: at.sort_order,
    time_slot: at.time_slot,
    title: exp.title,
    emoji: "🎟️",
    category: "tour",
    rating: exp.rating,
    review_count: exp.reviews,
    est_cost: exp.fromPrice != null && exp.currency === at.tripCurrency ? exp.fromPrice : null,
    duration_min: exp.durationMin,
    booking_url: exp.url,
    provider: "viator",
    why_for_you: at.why ?? ["🎟️ Bookable tour", price, exp.freeCancellation ? "free cancellation" : null].filter(Boolean).join(" · "),
  };
}
