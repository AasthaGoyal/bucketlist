/**
 * Public pages are cached at Vercel's edge, so the server can't know who is signed in. Instead a tiny script in
 * <head> looks for Supabase's session cookie before the first paint and sets <html data-signed-in>; CSS (the
 * `signed-in:` variant in globals.css) then shows the nav with no flash or layout jump. SessionChrome checks the
 * real session right after load and clears the mark if the cookie was stale.
 */

export const SIGNED_IN_ATTR = "data-signed-in";

/** Supabase's session cookie: sb-<project>-auth-token, or sb-<project>-auth-token.0, .1 … when split into chunks. */
const AUTH_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=[^;]/;

export function hasAuthCookie(cookie: string): boolean {
  return AUTH_COOKIE.test(cookie);
}

/**
 * Runs before the first paint (inline in <head>), so keep it tiny and free of imports. On the landing page it also
 * sends signed-in visitors to /home (the middleware doesn't run there, to keep the page fast); /home checks the
 * session properly and sends a stale one to /login.
 */
export const SIGNED_IN_SCRIPT = `try{if(${AUTH_COOKIE}.test(document.cookie)){if(location.pathname==="/")location.replace("/home");document.documentElement.setAttribute("${SIGNED_IN_ATTR}","")}}catch(e){}`;

export function markSignedIn(on: boolean) {
  if (on) document.documentElement.setAttribute(SIGNED_IN_ATTR, "");
  else document.documentElement.removeAttribute(SIGNED_IN_ATTR);
}
