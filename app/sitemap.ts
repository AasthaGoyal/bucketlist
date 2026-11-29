import type { MetadataRoute } from "next";
import { COUNTRIES } from "@/lib/guide/destinations";
import { CONTENT_UPDATED, SITE_URL, guideUpdated } from "@/lib/guide/guide-page";
import { allItineraryPages, itineraryPath } from "@/lib/guide/itineraries";
import { CITY_COUNTRY_IDS, cityPath } from "@/lib/guide/cities";

/**
 * Only indexable pages belong here (no auth pages, no ?query variants).
 * lastmod = when the content really changed (see CONTENT_UPDATED), never the build time.
 * New page types: add their list below so they're included automatically.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  const latestGuide = COUNTRIES.map((c) => guideUpdated(c.id)).sort().at(-1) ?? CONTENT_UPDATED.guides;
  return [
    { url: `${SITE_URL}/`, lastModified: d(CONTENT_UPDATED.home), changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/guides`, lastModified: d(latestGuide), changeFrequency: "weekly", priority: 0.9 },
    ...COUNTRIES.map((c) => ({ url: `${SITE_URL}/guides/${c.id}`, lastModified: d(guideUpdated(c.id)), changeFrequency: "monthly" as const, priority: 0.8 })),
    ...allItineraryPages().map(({ country, days }) => ({
      url: `${SITE_URL}${itineraryPath(country, days)}`, lastModified: d(CONTENT_UPDATED.itineraries), changeFrequency: "monthly" as const, priority: 0.7,
    })),
    ...COUNTRIES.filter((c) => CITY_COUNTRY_IDS.includes(c.id)).flatMap((c) =>
      c.highlights.map((h) => ({ url: `${SITE_URL}${cityPath(c, h)}`, lastModified: d(CONTENT_UPDATED.cities), changeFrequency: "monthly" as const, priority: 0.6 })),
    ),
    { url: `${SITE_URL}/explore`, lastModified: d(CONTENT_UPDATED.explore), changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/terms`, lastModified: d(CONTENT_UPDATED.legal), changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/privacy`, lastModified: d(CONTENT_UPDATED.legal), changeFrequency: "yearly", priority: 0.2 },
  ];
}
