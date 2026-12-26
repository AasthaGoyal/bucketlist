/**
 * Unsplash photos (https://unsplash.com/documentation). Rules we follow:
 * - hotlink the returned image URLs (images.unsplash.com), resized with imgix params
 * - credit the photographer + Unsplash with ?utm_source=bucketlist&utm_medium=referral links
 * - ping the photo's download_location when we choose it for display
 */
export type UnsplashPick = {
  id: string;
  raw: string;
  alt: string;
  author: string;
  authorUrl: string;
  color: string;
  likes: number;
};

export type UnsplashResult = {
  id: string;
  width: number;
  height: number;
  color: string | null;
  likes: number;
  alt_description: string | null;
  urls: { raw: string };
  links: { download_location: string };
  user: { name: string; links: { html: string } };
};

export const UTM = "utm_source=bucketlist&utm_medium=referral";

/** Resized image URL (imgix). */
export function unsplashUrl(raw: string, width: number, quality = 80, aspect?: "16:9" | "2:1" | "4:3" | "4:5") {
  return `${raw}${raw.includes("?") ? "&" : "?"}w=${width}${aspect ? `&ar=${aspect}` : ""}&q=${quality}&auto=format&fit=crop`;
}

export function unsplashCredit(p: Pick<UnsplashPick, "author" | "authorUrl">) {
  return { credit: `Photo: ${p.author} / Unsplash`, page: `${p.authorUrl}?${UTM}` };
}

/** Saturation & lightness (0–1) of a hex colour. */
export function hsl(hex: string | null) {
  const m = (hex ?? "").match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return { s: 0, l: 0.5 };
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const s = max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
  return { s, l };
}

/**
 * Rank search results for a bright, inspiring travel photo: landscape, colourful (dominant colour not grey),
 * not too dark, and well liked. Pure: unit-tested.
 */
export function rankPhotos(results: UnsplashResult[]) {
  return results
    .filter((r) => r.width >= r.height * 1.2 && r.width >= 1600)
    .map((r) => {
      const { s, l } = hsl(r.color);
      const colour = s >= 0.25 ? 1 : s >= 0.12 ? 0.6 : 0.25;
      const light = l < 0.18 ? 0.3 : l > 0.85 ? 0.6 : 1;
      return { r, score: Math.log10(10 + r.likes) * colour * light };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.r);
}

export function toPick(r: UnsplashResult): UnsplashPick {
  return { id: r.id, raw: r.urls.raw, alt: r.alt_description ?? "", author: r.user.name, authorUrl: r.user.links.html, color: r.color ?? "", likes: r.likes };
}

/** Unsplash's hourly limit is used up: try again later (don't remember fallbacks). */
export class UnsplashBusyError extends Error {}

/** Server-side search (needs UNSPLASH_ACCESS_KEY). Returns ranked results, best first. */
export async function searchUnsplash(query: string, perPage = 15): Promise<UnsplashResult[]> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return [];
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=landscape&content_filter=high&order_by=relevant`;
  const res = await fetch(url, { headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" }, signal: AbortSignal.timeout(8000) });
  if (res.status === 403 || res.status === 429) throw new UnsplashBusyError();
  if (!res.ok) return [];
  const json = (await res.json()) as { results: UnsplashResult[] };
  return rankPhotos(json.results ?? []);
}

/** Tell Unsplash a photo was chosen for display (required by their API guidelines). */
export async function trackDownload(r: Pick<UnsplashResult, "links">) {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return;
  await fetch(r.links.download_location, { headers: { Authorization: `Client-ID ${key}` }, signal: AbortSignal.timeout(5000) }).catch(() => {});
}
