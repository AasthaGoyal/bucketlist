import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isSignedOutOnly, needsSignIn } from "@/lib/route-access";
import { SOURCE_COOKIE, detectSource } from "@/lib/traffic-source";

export async function middleware(request: NextRequest) {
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
  const path = request.nextUrl.pathname;

  if (!data.user && needsSignIn(path)) {
    const url = request.nextUrl.clone();
    const next = path + request.nextUrl.search;
    url.pathname = "/login";
    url.search = path === "/home" ? "" : `?next=${encodeURIComponent(next)}`;
    return NextResponse.redirect(url);
  }
  if (data.user && isSignedOutOnly(path)) {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // First page view from YouTube (?utm_source=youtube or a youtube.com / youtu.be referrer): remember it for the
  // session. No maxAge = a session cookie. Not httpOnly: the GA events read it in the browser.
  if (!request.cookies.has(SOURCE_COOKIE)) {
    const source = detectSource(request.nextUrl, request.headers.get("referer"));
    if (source) response.cookies.set(SOURCE_COOKIE, source, { path: "/", sameSite: "lax", secure: request.nextUrl.protocol === "https:" });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|vendor/|favicon.ico|.*\\.(?:svg|png|jpg|json|mjs)$).*)"],
};
