/**
 * Where a visit came from, kept for the browser session, so plan_started / itinerary_generated events and partner
 * clicks can say "this visitor came from YouTube". The middleware (private pages) and TrafficSourceCookie (every
 * page, in the browser) set a session cookie (gone when the browser
 * closes) on the first page view from YouTube; it holds only the word "youtube", nothing about the person.
 */

export const SOURCE_COOKIE = "bl_src";
export const TRAFFIC_SOURCES = ["youtube"] as const;
export type TrafficSource = (typeof TRAFFIC_SOURCES)[number];

const YOUTUBE_HOSTS = /(^|\.)(youtube\.com|youtu\.be)$/i;

/** "youtube" if the URL has utm_source=youtube or the referrer is youtube.com / youtu.be, else null. */
export function detectSource(url: URL, referer: string | null | undefined): TrafficSource | null {
  if (url.searchParams.get("utm_source")?.trim().toLowerCase() === "youtube") return "youtube";
  if (referer) {
    try {
      if (YOUTUBE_HOSTS.test(new URL(referer).hostname)) return "youtube";
    } catch {
      /* not a URL */
    }
  }
  return null;
}

/** A cookie value we set ourselves, or null for anything else (cookies can be edited). */
export function parseSource(value: string | null | undefined): TrafficSource | null {
  return (TRAFFIC_SOURCES as readonly string[]).includes(value ?? "") ? (value as TrafficSource) : null;
}

/** Reads the source from document.cookie in the browser. */
export function sourceFromDocumentCookie(cookie: string): TrafficSource | null {
  const m = new RegExp(`(?:^|;\\s*)${SOURCE_COOKIE}=([^;]*)`).exec(cookie);
  return parseSource(m ? decodeURIComponent(m[1]) : null);
}
