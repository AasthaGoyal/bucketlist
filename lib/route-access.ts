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
