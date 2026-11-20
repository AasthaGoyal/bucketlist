/**
 * Free destination photos from Wikipedia / Wikimedia Commons (no API key).
 * We take a page's lead image, skip maps/flags/diagrams (.png/.svg/.gif), and resize through
 * Wikimedia's thumbnail service to a standard width. Each photo links back to its Commons page (credit).
 */
import { cached } from "./places-cache";
import { UnsplashBusyError, searchUnsplash, trackDownload, unsplashCredit, unsplashUrl } from "./unsplash";

export type Photo = { url: string; small: string; credit: string; page: string };

const UA = "BucketlistApp/0.1 (travel planner prototype)";
/** Wikimedia only serves certain thumbnail widths. */
export const WIDTHS = [500, 960, 1280, 1920] as const;

export function isPhotoFile(src: string) {
  return /\.(jpe?g|webp)(\?|$)/i.test(src);
}

/** ".../thumb/a/ae/File.jpg/330px-File.jpg?x" or ".../commons/a/ae/File.jpg" → thumbnail URL at `width`. */
export function thumbAt(src: string, width: (typeof WIDTHS)[number]) {
  const clean = src.split("?")[0].replace("//upload.wikimedia.org/", "//thumb.wikimedia.org/");
  const m = clean.match(/^(https:\/\/[^/]+\/wikipedia\/commons)\/(?:thumb\/)?([0-9a-f]\/[0-9a-f]{2}\/[^/]+)(?:\/\d+px-[^/]+)?$/);
  if (!m) return null;
  const file = m[2].split("/").pop()!;
  return `${m[1].replace("//upload.", "//thumb.")}/thumb/${m[2]}/${width}px-${file}`;
}

type Summary = { originalimage?: { source: string; width: number }; thumbnail?: { source: string }; title?: string };

/** Pure: pick a usable photo from a Wikipedia page summary. */
export function photoFromSummary(s: Summary): Photo | null {
  const src = s.originalimage?.source ?? s.thumbnail?.source;
  if (!src || !isPhotoFile(src)) return null;
  const width = s.originalimage?.width ?? 0;
  const big = width >= 1280 ? thumbAt(src, 1280) : src.split("?")[0];
  const small = width >= 500 ? thumbAt(src, 500) : src.split("?")[0];
  if (!big || !small) return null;
  const file = decodeURIComponent(src.split("?")[0].split("/").filter((p) => !/^\d+px-/.test(p)).pop() ?? "");
  return { url: big, small, credit: "Photo: Wikimedia Commons", page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}` };
}

async function summary(title: string): Promise<Summary | null> {
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  return res.ok ? ((await res.json()) as Summary) : null;
}

/** First title (in order) that has a real photo. Cached for a week; failures resolve to null. */
export async function photoFor(...titles: (string | null | undefined)[]): Promise<Photo | null> {
  const list = [...new Set(titles.filter((t): t is string => !!t?.trim()))];
  if (!list.length) return null;
  try {
    return await cached(`photo2:${list.join("|").toLowerCase()}`, async () => {
      // 1. Unsplash: bright, professional travel photos (when a key is set)
      for (const t of list.slice(0, 1)) {
        const best = (
          await searchUnsplash(t.replace(/^Tourism in /, ""), 10).catch((e) => {
            if (e instanceof UnsplashBusyError) throw e; // skip the cache; fall back below
            return [];
          })
        )[0];
        if (best) {
          await trackDownload(best);
          const credit = unsplashCredit({ author: best.user.name, authorUrl: best.user.links.html });
          return { url: unsplashUrl(best.urls.raw, 1280), small: unsplashUrl(best.urls.raw, 640), ...credit };
        }
      }
      // 2. Wikipedia lead image
      for (const t of list) {
        const p = photoFromSummary((await summary(t).catch(() => null)) ?? {});
        if (p) return p;
      }
      return null;
    });
  } catch (e) {
    if (!(e instanceof UnsplashBusyError)) return null;
    // Unsplash busy: use Wikipedia for now without caching, so Unsplash is tried again next time
    for (const t of list) {
      const p = photoFromSummary((await summary(t).catch(() => null)) ?? {});
      if (p) return p;
    }
    return null;
  }
}
