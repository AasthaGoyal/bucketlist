/**
 * Server-only data for city pages, cached across visitors with Next's data cache, so crawlers and visitors
 * never trigger repeat calls (our Supabase cache only works for signed-in users):
 *  - 10-year weather from Open-Meteo (free): 30 days
 *  - a photo (Unsplash, else Wikipedia; free): 30 days
 *  - top-rated Viator tours (free affiliate API): 1 day
 * No Google Places calls here: those cost money and can't be republished on public pages.
 */
import { unstable_cache } from "next/cache";
import { fetchClimate, type ClimateSummary } from "../climate";
import { photoFor, type Photo } from "../photos";
import { toursNear, type Experience } from "../viator";
import type { Country, Highlight } from "./destinations";
import { cityBusy } from "./cities";

const DAY = 86_400;

export async function cityClimate(c: Country, h: Highlight): Promise<ClimateSummary | null> {
  const load = unstable_cache(() => fetchClimate(h.lat, h.lng, cityBusy(c, h)), ["city-climate", c.id, h.name], { revalidate: 30 * DAY });
  try {
    return await load();
  } catch (err) {
    console.warn("[guides] city climate unavailable for", h.name, (err as Error).message);
    return null;
  }
}

export async function cityPhoto(c: Country, h: Highlight): Promise<Photo | null> {
  const load = unstable_cache(() => photoFor(`${h.name} ${c.name}`, h.name), ["city-photo", c.id, h.name], { revalidate: 30 * DAY });
  return load().catch(() => null);
}

/** Up to 6 tours with at least 4.5★ and 50 reviews, best-reviewed first. [] when Viator is off or slow. */
export async function cityTours(c: Country, h: Highlight): Promise<Experience[]> {
  const load = unstable_cache(
    async () => {
      const all = await toursNear(h.name, h.lat, h.lng, "USD", 8000);
      if (!all.length) throw new Error("no tours (don't cache an empty answer)");
      return all;
    },
    ["city-tours", c.id, h.name],
    { revalidate: DAY },
  );
  const all = await load().catch(() => [] as Experience[]);
  return all
    .filter((t) => t.rating >= 4.5 && t.reviews >= 50)
    .sort((a, b) => b.reviews - a.reviews)
    .slice(0, 6);
}
