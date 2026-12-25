/**
 * Which paths need a signed-in user. Only these real private sections redirect to /login;
 * everything else (public pages, and made-up URLs like "/day" that crawlers guess from page text)
 * falls through, so unknown paths get a proper 404 instead of a login redirect.
 */
export const PRIVATE_SECTIONS = ["/home", "/trips", "/map", "/account", "/onboarding", "/admin"];

/** Pages a signed-in user has no reason to see (the middleware sends them to /home). The landing page "/" too. */
export const SIGNED_OUT_ONLY = ["/login", "/signup", "/verify"];

function inSection(path: string, section: string) {
  return path === section || path.startsWith(section + "/");
}

export function needsSignIn(path: string): boolean {
  return PRIVATE_SECTIONS.some((s) => inSection(path, s));
}

export function isSignedOutOnly(path: string): boolean {
  // "/" exactly: checked here rather than in the page, so the landing page can be cached for everyone
  return path === "/" || SIGNED_OUT_ONLY.some((s) => inSection(path, s));
}

/**
 * Public pages that are the same for everyone and served from Vercel's cache: the middleware skips the Supabase
 * sign-in check for these (it was a round trip on every request for signed-in visitors, even for robots.txt).
 * Pages that read the user on the server (/explore, /share …) are not listed: they need the middleware to refresh
 * an expired session first.
 */
export const STATIC_PUBLIC = ["/guides", "/blog", "/videos", "/privacy", "/terms", "/disclosure", "/robots.txt", "/sitemap.xml", "/opengraph-image"];

export function isStaticPublic(path: string): boolean {
  return STATIC_PUBLIC.some((s) => inSection(path, s));
}
