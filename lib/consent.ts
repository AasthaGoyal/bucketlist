/**
 * Cookie consent, for visitors in Europe, the UK and Switzerland only (their law needs it; NZ's doesn't). For them,
 * Google Analytics runs in consent-denied mode (no cookies), and the Travelpayouts script and the YouTube cookie
 * wait, until they press Accept on the banner. Everyone else keeps analytics with no banner. Clarity already runs
 * without cookies in Europe unless told otherwise; it gets the same signal.
 *
 * Pages are cached and the same for everyone, so "in Europe" is decided in the browser from its time zone (the
 * middleware, which does see the visitor's country, uses EUROPE_COUNTRIES for the YouTube cookie). The choice is
 * kept in a cookie, a strictly necessary one, so the middleware can read it too.
 */

export const CONSENT_COOKIE = "bl_consent";
export type ConsentChoice = "granted" | "denied";
/** About 6 months: then European visitors are asked again. */
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 182;
/** Dispatched on window to open the banner again (footer "Cookie settings") and after a choice is made. */
export const CONSENT_OPEN_EVENT = "bl-consent-open";
export const CONSENT_CHANGED_EVENT = "bl-consent-changed";

/** Time zones in the EEA, UK and Switzerland (Europe/* also takes in a few non-EU countries: asking them is harmless). */
const EUROPE_TZ = /^(?:Europe\/|Atlantic\/(?:Reykjavik|Canary|Madeira|Azores|Faroe)|Arctic\/Longyearbyen)/;

/** EEA + UK + Switzerland, as ISO country codes (Vercel's x-vercel-ip-country). */
export const EUROPE_COUNTRIES = new Set(
  "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split(" "),
);

export function inEuropeTimeZone(timeZone: string | null | undefined): boolean {
  return EUROPE_TZ.test(timeZone ?? "");
}

const COOKIE_RE = new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE}=(granted|denied)(?:;|$)`);

/** The stored choice, or null if none (or the cookie was edited to something else). */
export function consentFromCookie(cookie: string): ConsentChoice | null {
  return (COOKIE_RE.exec(cookie)?.[1] as ConsentChoice | undefined) ?? null;
}

/** granted / denied once chosen; before that, "pending" in Europe (show the banner) and "granted" elsewhere. */
export function consentState(cookie: string, timeZone: string | null | undefined): ConsentChoice | "pending" {
  return consentFromCookie(cookie) ?? (inEuropeTimeZone(timeZone) ? "pending" : "granted");
}

/**
 * Inline JS (no imports) for the GA bootstrap in <head>: sets `var g` to "granted" or "denied" with the same rules
 * as consentState, so Google's consent default is set before gtag('config') ever runs.
 */
export const CONSENT_DEFAULT_JS =
  `var g='granted';try{var m=document.cookie.match(${COOKIE_RE});` +
  `var tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';` +
  `g=m?m[1]:(${EUROPE_TZ}.test(tz)?'denied':'granted')}catch(e){}`;

/** Google Consent Mode v2 fields, all set alike: the site runs no ads, so there's nothing to tell apart. */
export function googleConsent(on: boolean) {
  const v = on ? "granted" : "denied";
  return { analytics_storage: v, ad_storage: v, ad_user_data: v, ad_personalization: v };
}

/** Browser only: remember the choice for about 6 months. */
export function saveConsent(choice: ConsentChoice) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${choice}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax${secure}`;
}
