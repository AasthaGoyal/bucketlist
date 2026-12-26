import type { MetadataRoute } from "next";
import { COUNTRIES } from "@/lib/guide/destinations";
import { CITY_UPDATED, CONTENT_UPDATED, SITE_URL, guideUpdated } from "@/lib/guide/guide-page";
import { allItineraryPages, itineraryPath } from "@/lib/guide/itineraries";
import { CITY_COUNTRY_IDS, cityPath } from "@/lib/guide/cities";
import { CITY_DAY_PLANS, dayPlanPath } from "@/lib/guide/city-day-plans";
import { allVideos } from "@/lib/guide/videos";
import { blogPagePath, getPosts, POSTS_PER_PAGE, postPath } from "@/lib/blog";

/**
 * Only indexable pages belong here (no auth pages, no ?query variants).
 * lastmod = when the content really changed (see CONTENT_UPDATED), never the build time.
 * New page types: add their list below so they're included automatically.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  const latestGuide = COUNTRIES.map((c) => guideUpdated(c.id)).sort().at(-1) ?? CONTENT_UPDATED.guides;
  // published posts only; /blog itself is listed once there's something on it (it's noindex while empty)
  const posts = getPosts();
  const latestPost = posts.map((p) => p.updatedAt).sort().at(-1);
  const blogPages = Math.ceil(posts.length / POSTS_PER_PAGE);
  const blog: MetadataRoute.Sitemap = latestPost
    ? [
        ...Array.from({ length: blogPages }, (_, i) => ({ url: `${SITE_URL}${blogPagePath(i + 1)}`, lastModified: d(latestPost), changeFrequency: "weekly" as const, priority: i ? 0.4 : 0.8 })),
        ...posts.map((p) => ({ url: `${SITE_URL}${postPath(p.slug)}`, lastModified: d(p.updatedAt), changeFrequency: "monthly" as const, priority: 0.7 })),
      ]
    : [];
  return [
    { url: `${SITE_URL}/`, lastModified: d(CONTENT_UPDATED.home), changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/guides`, lastModified: d(latestGuide), changeFrequency: "weekly", priority: 0.9 },
    ...COUNTRIES.map((c) => ({ url: `${SITE_URL}/guides/${c.id}`, lastModified: d(guideUpdated(c.id)), changeFrequency: "monthly" as const, priority: 0.8 })),
    ...allItineraryPages().map(({ country, days }) => ({
      url: `${SITE_URL}${itineraryPath(country, days)}`, lastModified: d(CONTENT_UPDATED.itineraries), changeFrequency: "monthly" as const, priority: 0.7,
    })),
    ...COUNTRIES.filter((c) => CITY_COUNTRY_IDS.includes(c.id)).flatMap((c) =>
      c.highlights.map((h) => ({ url: `${SITE_URL}${cityPath(c, h)}`, lastModified: d(CITY_UPDATED[cityPath(c, h)] ?? CONTENT_UPDATED.cities), changeFrequency: "monthly" as const, priority: 0.6 })),
    ),
    ...CITY_DAY_PLANS.map((p) => ({ url: `${SITE_URL}${dayPlanPath(p)}`, lastModified: d(p.updated), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...blog,
    ...(allVideos().length ? [{ url: `${SITE_URL}/videos`, lastModified: d(allVideos()[0].publishedAt.slice(0, 10)), changeFrequency: "weekly" as const, priority: 0.6 }] : []),
    { url: `${SITE_URL}/explore`, lastModified: d(CONTENT_UPDATED.explore), changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/terms`, lastModified: d(CONTENT_UPDATED.legal), changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/privacy`, lastModified: d(CONTENT_UPDATED.privacy), changeFrequency: "yearly", priority: 0.2 },
  ];
}
