/**
 * No-AI itinerary engine. Used when AI_PROVIDER=rules, or automatically when the AI provider is
 * out of quota/unavailable. Same live, freshness-filtered Google Places data; deterministic logic.
 */
import { searchVettedPlaces, type VettedPlace } from "../places";
import type { IdeaPlace } from "../schemas";
import { km } from "../route";
import { DAY_TRIP_FOOD_KM, kindOfCategory, medianCentre, minutesFrom, splitByReach, stopCentre } from "./nearby";
import { dedupePlaces, likelyDuplicate, type DupCandidate } from "./dedupe";
import type { Itinerary, ItineraryActivity, Profile, TripRequest } from "../schemas";
import type { ItineraryProvider } from "./shared";

// ───────────── interests → searches ─────────────

const INTEREST_QUERIES: Record<string, string> = {
  beaches: "best beaches",
  hiking: "scenic hiking trails",
  "street food": "street food",
  history: "historic sites",
  museums: "museums",
  wellness: "spa",
  architecture: "architecture landmarks",
  neighbourhoods: "charming neighbourhoods to walk",
  cocktails: "cocktail bars",
  rooftops: "rooftop bars with views",
  clubs: "nightclubs",
  "live music": "live music venues",
  "fine dining": "fine dining restaurants",
  "local cuisine": "traditional local restaurants",
  stargazing: "stargazing spots",
  "sunrise spots": "sunrise viewpoints",
  cycling: "bike tours",
  kayaking: "kayaking",
  "extreme sports": "adventure activities",
  diving: "diving and snorkeling",
  art: "art galleries",
  markets: "local markets",
  shopping: "independent shops",
  coffee: "specialty coffee",
  photography: "photo spots",
  viewpoints: "viewpoints",
  wildlife: "wildlife experiences",
  wine: "wine bars",
  "craft beer": "craft breweries",
};

const TYPE_QUERIES: Record<string, string> = {
  relax: "relaxing gardens and parks",
  adventure: "outdoor adventures",
  culture: "cultural attractions",
  foodie: "best local restaurants",
  nightlife: "bars",
  nature: "nature spots",
};

const MAX_SEARCHES = 8;

export function planSearches(profile: Profile, destination: string): { query: string; interest: string }[] {
  const out: { query: string; interest: string }[] = [];
  const seen = new Set<string>();
  const add = (q: string, interest: string) => {
    if (seen.has(q) || out.length >= MAX_SEARCHES) return;
    seen.add(q);
    out.push({ query: `${q} in ${destination}`, interest });
  };
  // Food is always needed: breakfast + one interest-led food search.
  add("popular breakfast cafes", "breakfast");
  add(profile.interests.includes("street food") ? "street food" : "traditional local restaurants", "local food");
  profile.interests.forEach((i) => INTEREST_QUERIES[i] && add(INTEREST_QUERIES[i], i));
  profile.traveler_types.forEach((t) => add(TYPE_QUERIES[t], t));
  add("hidden gems", "hidden gems");
  add("must see attractions", "sights");
  return out;
}

// ───────────── classification ─────────────

type Role = "breakfast" | "food" | "night" | "sight";

const TYPE_HINTS: { match: RegExp; role: Role; emoji: string; category: string }[] = [
  // Cafés/bakeries (in any language) are breakfast spots, never the dinner pick.
  { match: /bakery|cafe|café|coffee|kaffe|koffie|kahve|breakfast|brunch|pastelaria|padaria|patisserie|pâtisserie|boulangerie/, role: "breakfast", emoji: "☕", category: "café" },
  { match: /night ?club/, role: "night", emoji: "🪩", category: "nightlife" },
  // whole words only: "Plage publique" and "Public Beach" aren't pubs
  { match: /\bbar\b|\bpub\b|wine|brewery/, role: "night", emoji: "🍸", category: "bar" },
  { match: /restaurant|food|meal|diner|steak|seafood|pizza|sushi|ramen/, role: "food", emoji: "🍽️", category: "food" },
  { match: /viewpoint|miradouro|mirador|belvedere|observation|lookout/, role: "sight", emoji: "🌅", category: "viewpoint" },
  { match: /aquarium|ocean[aá]ri/, role: "sight", emoji: "🐠", category: "aquarium" },
  { match: /museum/, role: "sight", emoji: "🏛️", category: "museum" },
  { match: /art_gallery|gallery/, role: "sight", emoji: "🎨", category: "art" },
  { match: /park|garden|national_park|hiking|trail/, role: "sight", emoji: "🌳", category: "nature" },
  { match: /beach|\bplage\b|\bplaya\b|\bpraia\b|\bspiaggia\b|\bstrand\b/, role: "sight", emoji: "🏖️", category: "beach" },
  { match: /\bspa\b|wellness/, role: "sight", emoji: "🧖", category: "wellness" },
  { match: /market|shopping|store/, role: "sight", emoji: "🛍️", category: "market" },
  { match: /church|temple|mosque|cathedral|place of worship/, role: "sight", emoji: "⛪", category: "landmark" },
  { match: /castle|monument|historical|landmark/, role: "sight", emoji: "🏰", category: "landmark" },
  { match: /zoo|wildlife|safari/, role: "sight", emoji: "🐘", category: "wildlife" },
  // "tour" as a word: every "tourist_attraction" isn't an adventure
  { match: /\btours?\b|adventure|sport/, role: "sight", emoji: "🧗", category: "adventure" },
];

export function classify(p: VettedPlace): { role: Role; emoji: string; category: string } {
  const t = `${p.type ?? ""} ${p.name}`.toLowerCase().replace(/_/g, " ");
  return TYPE_HINTS.find((h) => h.match.test(t)) ?? { role: "sight", emoji: "📍", category: "sight" };
}

// ───────────── day templates by pace ─────────────

const TEMPLATES: Record<Profile["pace"], { role: Role; slot: ItineraryActivity["time_slot"]; minutes: number }[]> = {
  slow: [
    { role: "sight", slot: "morning", minutes: 150 },
    { role: "food", slot: "evening", minutes: 120 },
  ],
  balanced: [
    { role: "sight", slot: "morning", minutes: 120 },
    { role: "food", slot: "afternoon", minutes: 75 },
    { role: "sight", slot: "afternoon", minutes: 120 },
    { role: "food", slot: "evening", minutes: 105 },
  ],
  packed: [
    { role: "breakfast", slot: "morning", minutes: 45 },
    { role: "sight", slot: "morning", minutes: 105 },
    { role: "food", slot: "afternoon", minutes: 60 },
    { role: "sight", slot: "afternoon", minutes: 105 },
    { role: "food", slot: "evening", minutes: 90 },
    { role: "night", slot: "evening", minutes: 90 },
  ],
};

const PRICE_WEIGHT: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 0.6,
  PRICE_LEVEL_MODERATE: 1,
  PRICE_LEVEL_EXPENSIVE: 1.8,
  PRICE_LEVEL_VERY_EXPENSIVE: 2.8,
};

// ───────────── geometry ─────────────

type Pt = { lat: number; lng: number };
type MaybePt = { lat?: number | null; lng?: number | null };
function dist(a: Pt, b: Pt) {
  const dLat = a.lat - b.lat;
  const dLng = (a.lng - b.lng) * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

/** Split places into `k` geographic groups (farthest-point seeds, then nearest assignment with capacity). */
export function clusterByDay<T extends MaybePt>(items: T[], k: number): T[][] {
  const located = items.filter((i) => i.lat != null && i.lng != null) as (T & Pt)[];
  const unlocated = items.filter((i) => i.lat == null || i.lng == null);
  const groups: T[][] = Array.from({ length: k }, () => []);
  if (!located.length) {
    items.forEach((it, i) => groups[i % k].push(it));
    return groups;
  }
  const seeds: Pt[] = [located[0]];
  while (seeds.length < Math.min(k, located.length)) {
    let best = located[0];
    let bestD = -1;
    for (const p of located) {
      const d = Math.min(...seeds.map((s) => dist(s, p)));
      if (d > bestD) [best, bestD] = [p, d];
    }
    seeds.push(best);
  }
  const cap = Math.ceil(located.length / seeds.length);
  for (const p of located) {
    const order = seeds.map((s, i) => ({ i, d: dist(s, p) })).sort((a, b) => a.d - b.d);
    const slot = order.find((o) => groups[o.i].length < cap) ?? order[0];
    groups[slot.i].push(p);
  }
  unlocated.forEach((it) => groups.reduce((a, b) => (a.length <= b.length ? a : b)).push(it));
  return groups;
}

// ───────────── engine ─────────────

type Candidate = VettedPlace & { interest: string; role: Role; emoji: string; category: string; score: number };

function score(p: VettedPlace) {
  return p.rating * Math.log10(10 + p.review_count);
}

const WHY: Record<Role, (c: Candidate) => string> = {
  breakfast: (c) => `A well-loved start to the day: ⭐ ${c.rating} from ${c.review_count.toLocaleString("en-GB")} reviews.`,
  food: (c) => `Picked for your love of ${c.interest}: ⭐ ${c.rating} with recent reviews.`,
  night: (c) => `Your evening ${c.category} pick: ⭐ ${c.rating}, still buzzing in recent reviews.`,
  sight: (c) => `Matches your interest in ${c.interest}: ⭐ ${c.rating} from ${c.review_count.toLocaleString("en-GB")} reviews.`,
};

export function buildItinerary(
  profile: Profile,
  trip: TripRequest,
  found: { place: VettedPlace; interest: string }[],
): { itinerary: Itinerary; places: Map<string, VettedPlace> } {
  const places = new Map<string, VettedPlace>();
  let candidates: Candidate[] = [];
  const excluded = new Set(trip.exclude_place_ids ?? []);
  for (const { place, interest } of found) {
    if (places.has(place.place_id) || excluded.has(place.place_id)) continue;
    places.set(place.place_id, place);
    candidates.push({ ...place, interest, ...classify(place), score: score(place) });
  }

  // The same place listed twice (another name or language): keep the listing with more reviews.
  const dups = dedupePlaces(candidates, dupCategory);
  if (dups.removed.length) console.log(`[dedupe] ${dups.removed.map((r) => `${r.dropped.name} ≈ ${r.kept.name}`).join("; ")}`);
  candidates = dups.kept;

  // Days only use places within reach of the stop's centre; farther ones stay in `places` for "More places" (day trips).
  const reachCentre = stopCentre(candidates, trip.centre);
  const all = candidates;
  candidates = splitByReach(all, reachCentre).near;

  const template = TEMPLATES[profile.pace];
  const perActivity = trip.budget / Math.max(1, trip.days * template.length);
  const used = new Set<string>();
  // How often each searched interest has been picked: every interest gets a turn before any repeats, so a
  // high-scoring museum list can't crowd out all the beaches the traveller asked for.
  const interestUses = new Map<string, number>();
  const groups = clusterByDay(candidates, trip.days);

  // Arrival day: travel eats the morning (> 2 h) or most of the day (> 5 h).
  const travel = trip.arrival_travel_min ?? 0;
  const arrivalSkip = new Set<ItineraryActivity["time_slot"]>(travel > 300 ? ["morning", "afternoon"] : travel > 120 ? ["morning"] : []);

  const days = groups.map((group, dayIndex) => {
    const centroid = centre(group.length ? group : candidates);
    const activities: ItineraryActivity[] = [];
    for (const step of template) {
      if (dayIndex === 0 && arrivalSkip.has(step.slot)) continue;
      const pick =
        best(group, step.role, used, interestUses) ??
        // borrow the nearest unused match from other days' pools
        nearest(candidates, step.role, used, centroid) ??
        (step.role === "breakfast" || step.role === "night" ? null : best(candidates, "sight", used));
      if (!pick) continue;
      used.add(pick.place_id);
      // only sights count: a restaurant found by the beach search doesn't mean the beaches are covered
      if (pick.role === "sight") interestUses.set(pick.interest, (interestUses.get(pick.interest) ?? 0) + 1);
      activities.push({
        place_id: pick.place_id,
        title: pick.name,
        emoji: pick.emoji,
        category: pick.category,
        time_slot: step.slot,
        est_cost: Math.round(perActivity * (PRICE_WEIGHT[pick.price_level ?? ""] ?? (pick.role === "sight" ? 0.5 : 1))),
        duration_min: step.minutes,
        why_for_you: WHY[pick.role](pick),
      });
    }
    return { day_index: dayIndex, theme: "", neighborhood: shortArea(group[0]?.address ?? ""), activities };
  });

  coverInterests(days, candidates, used, interestUses);
  for (const day of days) {
    const sightNames = day.activities.filter((a) => a.category !== "food" && a.category !== "café").map((a) => a.title);
    const emojis = [...new Set(day.activities.map((a) => a.emoji))].slice(0, 3).join("");
    day.theme = `${emojis} ${sightNames[0] ? `Around ${sightNames[0]}` : `Day ${day.day_index + 1}`}`.trim();
  }

  // Cost estimates are derived from the budget; if pricier places push the total over, scale them back in.
  const total = days.flatMap((d) => d.activities).reduce((s, a) => s + a.est_cost, 0);
  if (total > trip.budget && total > 0) {
    const k = (trip.budget * 0.95) / total;
    days.forEach((d) => d.activities.forEach((a) => (a.est_cost = Math.round(a.est_cost * k))));
  }

  return {
    places,
    itinerary: {
      cover_emoji: "🧳",
      summary: `${trip.days} day${trip.days > 1 ? "s" : ""} in ${trip.destination} built around ${
        profile.interests.slice(0, 3).join(", ") || "your vibe"
      }. Every stop is open, rated 4.0+ and recently reviewed.`,
      days,
    },
  };
}

function best(pool: Candidate[], role: Role, used: Set<string>, interestUses?: Map<string, number>) {
  const uses = (c: Candidate) => interestUses?.get(c.interest) ?? 0;
  return pool.filter((c) => c.role === role && !used.has(c.place_id)).sort((a, b) => uses(a) - uses(b) || b.score - a.score)[0] ?? null;
}

/**
 * Final pass: a searched sight interest that got no stop (e.g. Nice's beaches losing every slot to museums with far
 * more reviews) replaces a stop of an interest that appears twice, on the day closest to one of its places.
 */
function coverInterests(
  days: { activities: ItineraryActivity[] }[],
  candidates: Candidate[],
  used: Set<string>,
  interestUses: Map<string, number>,
) {
  const byId = new Map(candidates.map((c) => [c.place_id, c]));
  const missing = [...new Set(candidates.filter((c) => c.role === "sight").map((c) => c.interest))].filter((i) => !interestUses.get(i));
  for (const interest of missing) {
    const options = candidates.filter((c) => c.role === "sight" && c.interest === interest && !used.has(c.place_id) && c.lat != null);
    let bestSwap: { day: number; slot: number; pick: Candidate; d: number } | null = null;
    days.forEach((day, di) => {
      const mid = centre(day.activities.map((a) => byId.get(a.place_id)).filter((c): c is Candidate => !!c));
      if (!mid) return;
      day.activities.forEach((a, ai) => {
        const was = byId.get(a.place_id);
        if (!was || was.role !== "sight" || (interestUses.get(was.interest) ?? 0) < 2) return;
        for (const pick of options) {
          const d = dist(mid, pick as Pt);
          if (!bestSwap || d < bestSwap.d) bestSwap = { day: di, slot: ai, pick, d };
        }
      });
    });
    if (!bestSwap) continue;
    const { day, slot, pick } = bestSwap as { day: number; slot: number; pick: Candidate };
    const old = days[day].activities[slot];
    const was = byId.get(old.place_id)!;
    interestUses.set(was.interest, (interestUses.get(was.interest) ?? 1) - 1);
    interestUses.set(pick.interest, 1);
    used.delete(old.place_id);
    used.add(pick.place_id);
    days[day].activities[slot] = {
      ...old,
      place_id: pick.place_id,
      title: pick.name,
      emoji: pick.emoji,
      category: pick.category,
      why_for_you: WHY.sight(pick),
    };
  }
}

function nearest(pool: Candidate[], role: Role, used: Set<string>, from: Pt | null) {
  const options = pool.filter((c) => c.role === role && !used.has(c.place_id));
  if (!options.length) return null;
  if (!from) return options.sort((a, b) => b.score - a.score)[0];
  return options
    .map((c) => ({ c, d: c.lat != null && c.lng != null ? dist(from, { lat: c.lat, lng: c.lng }) : 99 }))
    .sort((a, b) => a.d - b.d)[0].c;
}

function centre(items: MaybePt[]): Pt | null {
  const pts = items.filter((i) => i.lat != null && i.lng != null) as Pt[];
  if (!pts.length) return null;
  return { lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length };
}

/**
 * Category used to compare possible duplicates: food, café and bar listings compare as a group (the AI and Google
 * name them differently); sights keep their own category, so a museum never matches the park next door.
 */
export function dupCategory(p: DupCandidate & { type?: string | null }): string {
  const cat = p.category ?? ("type" in p ? classify(p as VettedPlace).category : "");
  const kind = kindOfCategory(cat);
  return kind === "sight" ? (cat ?? "").toLowerCase() : kind;
}

/** "Rua X 12, 1100-001 Lisboa, Portugal" → "Lisboa" */
function shortArea(address: string) {
  const parts = address.split(",").map((s) => s.trim()).filter(Boolean);
  const area = parts.length >= 2 ? parts[parts.length - 2] : parts[0] ?? "";
  return area.replace(/^[\d\s-]+/, "").replace(/\s+\d[\d-]*$/, "");
}

export const rulesProvider: ItineraryProvider = {
  name: "rules",

  async generateItinerary(profile, trip) {
    const searches = planSearches(profile, trip.destination);
    const results = await Promise.all(
      searches.map(async (s) => {
        try {
          const { vetted } = await searchVettedPlaces(s.query);
          return vetted.map((place) => ({ place, interest: s.interest }));
        } catch {
          return [];
        }
      }),
    );
    const found = results.flat();
    if (!found.length) throw new Error("No live places found for this destination. Check the destination name or the Places API key.");
    return buildItinerary(profile, trip, found);
  },

  async suggestSwap(_profile, destination, current, exclude) {
    const { vetted } = await searchVettedPlaces(`${current.category ?? current.title} near ${current.address || destination}`);
    const option = vetted.filter((p) => !exclude.includes(p.place_id)).sort((a, b) => score(b) - score(a))[0];
    if (!option) throw new Error("No fresh alternatives found nearby.");
    const c = { ...option, interest: current.category ?? "this", ...classify(option), score: score(option) };
    return {
      place: option,
      activity: {
        place_id: option.place_id,
        title: option.name,
        emoji: c.emoji,
        category: c.category,
        time_slot: current.time_slot as ItineraryActivity["time_slot"],
        est_cost: Number(current.est_cost) || 0,
        duration_min: current.duration_min || 90,
        why_for_you: WHY[c.role](c),
      },
    };
  },
};

/**
 * Unused vetted places, best first, for the Ideas tray ("More places"). Places beyond the day limit come after the
 * nearby ones, marked as day trips with the travel time and, when one was fetched, a food place near them.
 */
export function ideasFrom(places: Map<string, VettedPlace>, usedIds: Set<string>, limit = 15, centre?: Pt | null, dayTrips = 5): IdeaPlace[] {
  const all = [...places.values()];
  const mid = centre ?? medianCentre(all);
  const toIdea = (p: VettedPlace) => {
    const c = classify(p);
    return {
      place_id: p.place_id, name: p.name, address: p.address, lat: p.lat, lng: p.lng,
      rating: p.rating, review_count: p.review_count, emoji: c.emoji, category: c.category, role: c.role,
    };
  };
  const usedPlaces = all.filter((p) => usedIds.has(p.place_id));
  const unused = dedupePlaces(all.filter((p) => !usedIds.has(p.place_id)), dupCategory)
    .kept.filter((p) => !usedPlaces.some((u) => likelyDuplicate(u, p, dupCategory)))
    .sort((a, b) => score(b) - score(a));
  const { near, far } = splitByReach(unused, mid);
  const food = all.filter((p) => !usedIds.has(p.place_id) && classify(p).role === "food" && p.lat != null && p.lng != null);
  const trips = far
    .filter((p) => classify(p).role === "sight")
    .slice(0, dayTrips)
    .map((p) => {
      const lunch = food
        .filter((f) => f.place_id !== p.place_id && km(f as Pt, p as Pt) <= DAY_TRIP_FOOD_KM)
        .sort((a, b) => score(b) - score(a))[0];
      return { ...toIdea(p), day_trip_min: minutesFrom(mid, p), food_near: lunch ? toIdea(lunch) : null };
    });
  return [...near.slice(0, limit).map(toIdea), ...trips];
}
