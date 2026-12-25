/**
 * Google Analytics 4: on only when the GA_MEASUREMENT_ID env var is set (e.g. G-XXXXXXX).
 * It's a server-side variable: the root layout reads it and writes the gtag setup into the page,
 * so no NEXT_PUBLIC_ variable is needed. Vercel Analytics keeps running alongside it.
 */

import { CONSENT_DEFAULT_JS } from "./consent";
import { sourceFromDocumentCookie } from "./traffic-source";

/** The custom events from the brief. */
export type AnalyticsEvent = "plan_started" | "itinerary_generated" | "signup_completed" | "affiliate_click" | "pin_saved";

/** The measurement ID if it's set and well-formed (it goes into an inline script, so nothing else is allowed). */
export function gaMeasurementId(raw = process.env.GA_MEASUREMENT_ID): string | null {
  const id = raw?.trim().toUpperCase() ?? "";
  return /^G-[A-Z0-9]{4,20}$/.test(id) ? id : null;
}

/**
 * Inline setup that runs while the HTML is parsed, before any React code: creates the gtag queue
 * so events from the very first moment are kept. gtag.js itself loads later, once the page is idle.
 * Google's consent default comes first: denied (no cookies) for European visitors until they accept, granted for
 * everyone else (lib/consent.ts).
 */
export function gaBootstrap(id: string): string {
  return (
    `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}${CONSENT_DEFAULT_JS}` +
    `gtag('consent','default',{analytics_storage:g,ad_storage:g,ad_user_data:g,ad_personalization:g});` +
    `gtag('js',new Date());gtag('config','${id}');`
  );
}

type Gtag = (...args: unknown[]) => void;

/** Events that carry traffic_source (e.g. "youtube") when the visit came from YouTube; see lib/traffic-source.ts. */
const SOURCE_EVENTS = new Set<AnalyticsEvent>(["plan_started", "itinerary_generated", "affiliate_click"]);

/** Sends one GA4 event. Safe to call anywhere: does nothing on the server or when GA is off. */
export function track(event: AnalyticsEvent, params: Record<string, string | number | boolean> = {}) {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (!gtag) return;
  if (SOURCE_EVENTS.has(event)) {
    const source = sourceFromDocumentCookie(document.cookie);
    if (source) params = { ...params, traffic_source: source };
  }
  // transport_type beacon: the event still arrives when the click opens a new page
  gtag?.("event", event, { ...params, transport_type: "beacon" });
}

/** Partner + page from an /api/out link, for affiliate_click. Returns null for any other link. */
export function affiliateClickParams(href: string): { partner: string; page: string } | null {
  let url: URL;
  try {
    url = new URL(href, "https://www.mybucketlist.travel");
  } catch {
    return null;
  }
  if (url.pathname !== "/api/out") return null;
  const partner = url.searchParams.get("p");
  if (!partner) return null;
  return { partner, page: url.searchParams.get("page") ?? "" };
}
