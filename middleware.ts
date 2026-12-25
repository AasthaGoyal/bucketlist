import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isSignedOutOnly, needsSignIn } from "@/lib/route-access";
import { SOURCE_COOKIE, detectSource } from "@/lib/traffic-source";
import { CONSENT_COOKIE, EUROPE_COUNTRIES } from "@/lib/consent";

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getUser();

  if (!data.user && needsSignIn(path)) {
    const url = request.nextUrl.clone();
    const next = path + request.nextUrl.search;
    url.pathname = "/login";
    url.search = path === "/home" ? "" : `?next=${encodeURIComponent(next)}`;
    return NextResponse.redirect(url);
  }
  if (data.user && isSignedOutOnly(path)) return redirectTo(request, "/home");
  return withSource(request, response);
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

function withSource(request: NextRequest, response: NextResponse) {
  // First page view from YouTube (?utm_source=youtube or a youtube.com / youtu.be referrer): remember it for the
  // session. No maxAge = a session cookie. Not httpOnly: the GA events read it in the browser.
  // European visitors (by Vercel's IP country): only after they accept cookies on the banner (lib/consent.ts)
  const inEurope = EUROPE_COUNTRIES.has(request.headers.get("x-vercel-ip-country") ?? "");
  if (inEurope && request.cookies.get(CONSENT_COOKIE)?.value !== "granted") return response;
  if (!request.cookies.has(SOURCE_COOKIE)) {
    const source = detectSource(request.nextUrl, request.headers.get("referer"));
    if (source) response.cookies.set(SOURCE_COOKIE, source, { path: "/", sameSite: "lax", secure: request.nextUrl.protocol === "https:" });
  }
  return response;
}

/**
 * Not run for files, the landing page "/" or the cached public pages (lib/route-access.ts STATIC_PUBLIC; the test
 * checks the two lists agree). Just running the middleware cost about 170 ms per page; those pages don't need it:
 * the landing redirect for signed-in visitors is in the <head> script, the YouTube cookie in TrafficSourceCookie.
 */
export const config = {
  matcher: [
    "/((?!$|_next/static|_next/image|vendor/|favicon.ico|(?:guides|blog|videos|privacy|terms|disclosure)(?:/|$)|robots\\.txt$|sitemap\\.xml$|opengraph-image|.*\\.(?:svg|png|jpg|json|mjs)$).*)",
  ],
};
