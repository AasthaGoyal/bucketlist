/**
 * What goes on a page's share images (Pinterest pin 1000×1500, Open Graph card 1200×630).
 * Pure: no fetching (the photo URL is resolved by the caller). Only facts already on the page.
 */
import type { Country, Highlight } from "./destinations";
import { bestLabel } from "../climate";
import { INSPO } from "../inspiration";
import { usd, guideCountry } from "./guide-page";
import { parseItinerarySlug, planItinerary } from "./itineraries";
import { cityBySlug, cityTiers } from "./cities";
import { dayPlanBySlug } from "./city-day-plans";

export type ShareCard = {
  eyebrow: string;
  title: string;
  facts: string;
  best: string | null;
  /** page path the card is for */
  path: string;
  kind: "guide" | "itinerary" | "city" | "blog";
  /** a specific photo (blog posts); otherwise the country/city photo */
  photo?: string | null;
  country: Country;
  city: Highlight | null;
};

/** "japan" | "japan/10-day-itinerary" | "new-zealand/queenstown" → card, or null if that page doesn't exist. */
export function shareCardFor(path: string): ShareCard | null {
  const [countryId, slug, extra] = path.split("/");
  if (extra !== undefined) return null;
  const c = guideCountry(countryId ?? "");
  if (!c) return null;
  const best = INSPO[c.id]?.best?.length ? `Best ${bestLabel(INSPO[c.id].best)}` : null;
  if (!slug) {
    return { eyebrow: "Travel guide", title: c.name, facts: `${c.days.ideal} days · from ${usd(c.dailyUsd[0])}/day`, best, path: `/guides/${c.id}`, kind: "guide", country: c, city: null };
  }
  const days = parseItinerarySlug(c, slug);
  if (days) {
    const plan = planItinerary(c, days);
    return {
      eyebrow: `${days}-day itinerary`,
      title: c.name,
      facts: `${days} days · ${plan.stops.length} stops · from ${usd(plan.totals[0])}`,
      best,
      path: `/guides/${c.id}/${slug}`,
      kind: "itinerary",
      country: c,
      city: null,
    };
  }
  const dp = dayPlanBySlug(c.id, slug);
  if (dp) {
    const daily = (c.highlights.find((x) => x.name === dp.city)?.dailyUsd ?? c.dailyUsd)[0];
    // country photo (already cached), not a city photo lookup
    return { eyebrow: `${dp.days}-day itinerary`, title: dp.city, facts: `${dp.days} days · ${dp.plan.length} areas · from ${usd(daily * dp.days)}`, best, path: `/guides/${c.id}/${slug}`, kind: "itinerary", country: c, city: null };
  }
  const h = cityBySlug(c, slug);
  if (!h) return null;
  return {
    eyebrow: c.name,
    title: h.name,
    facts: `${h.days} ${h.days === 1 ? "day" : "days"} · from ${usd(cityTiers(c, h)[0])}/day`,
    best: null,
    path: `/guides/${c.id}/${slug}`,
    kind: "city",
    country: c,
    city: h,
  };
}

export const pinImagePath = (pagePath: string) => `/pins/pin/${pagePath.replace(/^\/guides\//, "")}.png`;
export const ogImagePath = (pagePath: string) => `/pins/og/${pagePath.replace(/^\/guides\//, "")}.png`;

/** Pinterest's own "save" link (no script needed). */
export function pinterestSaveUrl(siteUrl: string, card: ShareCard, description: string) {
  const q = new URLSearchParams({ url: `${siteUrl}${card.path}`, media: `${siteUrl}${pinImagePath(card.path)}`, description });
  return `https://www.pinterest.com/pin/create/button/?${q.toString()}`;
}

/**
 * Open Graph / Twitter / Pinterest rich-pin metadata for a guide, itinerary or city page:
 * the 1200×630 card, article dates (Pinterest article rich pins) and the rich-pin flag.
 */
export function shareMetadata(pagePath: string, title: string, description: string, updated: string) {
  const card = shareCardFor(pagePath.replace(/^\/guides\//, ""));
  const og = card ? ogImagePath(card.path) : null;
  const images = og ? [{ url: og, width: 1200, height: 630, alt: `${card!.title}: ${card!.facts}` }] : [];
  return {
    openGraph: {
      title,
      description,
      url: pagePath,
      type: "article" as const,
      siteName: "Bucketlist",
      publishedTime: `${updated}T00:00:00Z`,
      modifiedTime: `${updated}T00:00:00Z`,
      authors: ["Bucketlist"],
      section: "Travel guides",
      images,
    },
    twitter: { card: "summary_large_image" as const, title, description, images: og ? [og] : [] },
    other: { "pinterest-rich-pin": "true" },
  };
}
