/**
 * Viator (Tripadvisor) bookable tours & tickets, via the Partner API v2 for affiliates (Basic access).
 * - Every productUrl already carries our affiliate tracking: never edit it.
 * - Search results are only shown, never stored as a catalogue; cached for a day.
 * Without VIATOR_API_KEY everything returns empty and the UI hides itself.
 */
import { cached } from "./places-cache";
import { km } from "./route";
import { VIBE_WORDS } from "./tour-picks";

export const VIATOR_CURRENCIES = ["AUD", "BRL", "CAD", "CHF", "DKK", "EUR", "GBP", "HKD", "INR", "JPY", "NOK", "NZD", "SEK", "SGD", "TWD", "USD", "ZAR"];
export const DISCLOSURE = "Bucketlist may earn a small commission if you book, at no extra cost to you.";
const MIN_REVIEWS = 20;

export type ViatorDestination = {
  destinationId: number | string;
  name: string;
  type?: string;
  center?: { latitude: number; longitude: number };
};

export type Experience = {
  code: string;
  title: string;
  blurb: string;
  image: string | null;
  rating: number;
  reviews: number;
  durationMin: number | null;
  fromPrice: number | null;
  currency: string;
  url: string;
  freeCancellation: boolean;
  private?: boolean;
};

export function viatorEnabled() {
  return !!process.env.VIATOR_API_KEY;
}

async function viatorFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = process.env.VIATOR_BASE_URL || "https://api.viator.com/partner";
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "exp-api-key": process.env.VIATOR_API_KEY ?? "",
      Accept: "application/json;version=2.0",
      "Accept-Language": "en-US",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Viator ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

/** All Viator destinations (refreshed weekly via the shared cache). */
let destinationsInFlight: Promise<ViatorDestination[]> | null = null;
export async function destinations(): Promise<ViatorDestination[]> {
  // several stops build at once: share one download instead of fetching the 1 MB list per stop
  destinationsInFlight ??= loadDestinations().finally(() => setTimeout(() => (destinationsInFlight = null), 60_000));
  return destinationsInFlight;
}

async function loadDestinations(): Promise<ViatorDestination[]> {
  return cached("viator:destinations", async () => {
    const json = await viatorFetch<{ destinations?: ViatorDestination[] }>("/destinations");
    // keep it small: only what we need to match places
    return (json.destinations ?? []).map((d) => ({ destinationId: d.destinationId, name: d.name, type: d.type, center: d.center }));
  });
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
/** Same city, different spelling: Lucerne/Luzern, Zürich/Zurich, Kraków/Krakow… */
function similar(a: string, b: string) {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x === y || x.startsWith(y) || y.startsWith(x)) return true;
  const n = Math.min(x.length, y.length);
  return n >= 4 && x.slice(0, 4) === y.slice(0, 4);
}

/** Pure: the Viator city for a stop. Name match within 40 km, else nearest city within 25 km. */
export function matchDestination(name: string, lat: number | null, lng: number | null, list: ViatorDestination[]) {
  const cities = list.filter((d) => !d.type || /city|town|village/i.test(d.type));
  const withDist = cities
    .filter((d) => d.center && lat != null && lng != null)
    .map((d) => ({ d, dist: km({ lat: lat!, lng: lng! }, { lat: d.center!.latitude, lng: d.center!.longitude }) }))
    .sort((a, b) => a.dist - b.dist);
  const byName = withDist.find((x) => x.dist <= 40 && similar(x.d.name, name));
  if (byName) return byName.d;
  if (withDist[0] && withDist[0].dist <= 25) return withDist[0].d;
  if (lat == null || lng == null) return cities.find((d) => norm(d.name) === norm(name)) ?? null;
  return null;
}

type Product = {
  productCode: string;
  title: string;
  description?: string;
  images?: { isCover?: boolean; variants?: { url: string; width: number; height: number }[] }[];
  reviews?: { totalReviews?: number; combinedAverageRating?: number };
  duration?: { fixedDurationInMinutes?: number; variableDurationFromMinutes?: number; variableDurationToMinutes?: number };
  pricing?: { summary?: { fromPrice?: number }; currency?: string };
  productUrl: string;
  flags?: string[];
};

/** Pure: a Viator product → what we show. Picks a ~720px image, the shortest sensible blurb. */
export function toExperience(p: Product, currency: string): Experience {
  const cover = p.images?.find((i) => i.isCover) ?? p.images?.[0];
  const variants = [...(cover?.variants ?? [])].sort((a, b) => a.width - b.width);
  const image = (variants.find((v) => v.width >= 480) ?? variants[variants.length - 1])?.url ?? null;
  const d = p.duration ?? {};
  const durationMin = d.fixedDurationInMinutes ?? d.variableDurationFromMinutes ?? null;
  const blurb = (p.description ?? "").replace(/\s+/g, " ").trim();
  return {
    code: p.productCode,
    title: p.title,
    blurb: blurb.length > 160 ? `${blurb.slice(0, 157).replace(/\s+\S*$/, "")}…` : blurb,
    image,
    rating: Math.round((p.reviews?.combinedAverageRating ?? 0) * 10) / 10,
    reviews: p.reviews?.totalReviews ?? 0,
    durationMin,
    fromPrice: p.pricing?.summary?.fromPrice ?? null,
    currency: p.pricing?.currency ?? currency,
    url: p.productUrl,
    freeCancellation: (p.flags ?? []).includes("FREE_CANCELLATION"),
    private: (p.flags ?? []).includes("PRIVATE_TOUR"),
  };
}

/** Pure: drop weakly-reviewed ones, then favour what fits the traveller, then rating × popularity. */
export function rankForVibe(list: Experience[], profile: { traveler_types?: string[]; interests?: string[] }) {
  const words = [
    ...(profile.traveler_types ?? []).flatMap((t) => VIBE_WORDS[t] ?? []),
    ...(profile.interests ?? []).map((i) => i.toLowerCase()),
  ];
  return list
    .filter((e) => e.reviews >= MIN_REVIEWS && e.rating >= 4)
    .map((e) => {
      const text = `${e.title} ${e.blurb}`.toLowerCase();
      const fit = words.filter((w) => text.includes(w)).length;
      return { e, score: Math.min(fit, 3) * 2 + e.rating * Math.log10(10 + e.reviews) };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e);
}

/** Top-rated experiences for a Viator destination (cached a day per destination + currency). */
export async function searchExperiences(destinationId: string | number, wantCurrency: string) {
  const currency = VIATOR_CURRENCIES.includes(wantCurrency) ? wantCurrency : "USD";
  return cached(`viator:search:${destinationId}:${currency}`, async () => {
    const json = await viatorFetch<{ products?: Product[] }>("/products/search", {
      method: "POST",
      body: JSON.stringify({
        filtering: { destination: String(destinationId), rating: { from: 4, to: 5 } },
        sorting: { sort: "TRAVELER_RATING", order: "DESCENDING" },
        pagination: { start: 1, count: 24 },
        currency,
      }),
    });
    return (json.products ?? []).map((p) => toExperience(p, currency));
  }, 86_400_000);
}

/**
 * Tours for one trip stop, or [] when Viator isn't set up, has no city there, is down or too slow.
 * Never throws, so it can run alongside trip building without ever breaking it.
 */
export async function toursNear(name: string, lat: number | null, lng: number | null, currency: string, timeoutMs = 15_000): Promise<Experience[]> {
  if (!viatorEnabled()) return [];
  const work = (async () => {
    const dest = matchDestination(name, lat, lng, await destinations());
    return dest ? searchExperiences(dest.destinationId, currency) : [];
  })().catch((err) => {
    console.warn("[viator]", (err as Error).message);
    return [] as Experience[];
  });
  const late = new Promise<Experience[]>((r) => setTimeout(() => r([]), timeoutMs));
  return Promise.race([work, late]);
}
