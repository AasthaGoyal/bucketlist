import { unstable_cache } from "next/cache";
import { fetchClimate, type ClimateSummary } from "../climate";
import { climatePoint } from "./guide-page";
import type { Country } from "./destinations";

const MONTH_SECONDS = 60 * 60 * 24 * 30;

/**
 * 10-year climate for a guide page, cached for 30 days per country so visits never wait on Open-Meteo.
 * Returns null if the weather service is down (the page then falls back to the hand-picked best months).
 */
export async function guideClimate(c: Country): Promise<ClimateSummary | null> {
  const p = climatePoint(c);
  const load = unstable_cache(() => fetchClimate(p.lat, p.lng, c.busy), ["guide-climate", c.id, String(p.lat), String(p.lng)], {
    revalidate: MONTH_SECONDS,
  });
  try {
    return await load();
  } catch (err) {
    console.warn("[guides] climate unavailable for", c.id, (err as Error).message);
    return null;
  }
}
