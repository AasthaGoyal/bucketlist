import { describe, expect, it } from "vitest";
import { STATIC_PUBLIC, isSignedOutOnly, isStaticPublic, needsSignIn } from "@/lib/route-access";
import { config } from "@/middleware";

describe("needsSignIn", () => {
  it("protects the private sections and their sub-pages", () => {
    for (const p of ["/home", "/trips", "/trips/abc", "/trips/abc/review", "/map", "/account", "/onboarding"]) expect(needsSignIn(p)).toBe(true);
  });
  it("leaves public pages alone", () => {
    for (const p of ["/", "/guides", "/guides/japan", "/explore", "/login", "/signup", "/share/xyz", "/privacy", "/api/places"]) expect(needsSignIn(p)).toBe(false);
  });
  it("lets made-up paths 404 instead of redirecting to login", () => {
    for (const p of ["/day", "/$", "/homepage", "/tripsx", "/mapping"]) expect(needsSignIn(p)).toBe(false);
  });
});

describe("isSignedOutOnly", () => {
  it("matches auth pages only", () => {
    expect(isSignedOutOnly("/login")).toBe(true);
    expect(isSignedOutOnly("/verify")).toBe(true);
    expect(isSignedOutOnly("/loginx")).toBe(false);
    expect(isSignedOutOnly("/forgot")).toBe(false);
  });
});

describe("isStaticPublic and the middleware matcher", () => {
  // Next compiles each matcher as a regular expression over the whole path
  const runsMiddleware = (path: string) => config.matcher.some((m) => new RegExp(`^${m}$`).test(path));

  it("lists the cached public pages", () => {
    for (const p of ["/guides", "/guides/japan", "/guides/japan/14-day-itinerary", "/blog", "/blog/some-post", "/privacy", "/robots.txt", "/sitemap.xml"]) expect(isStaticPublic(p)).toBe(true);
    for (const p of ["/", "/home", "/trips/abc", "/login", "/api/click", "/explore", "/share/xyz", "/guidesx", "/admin/clicks"]) expect(isStaticPublic(p)).toBe(false);
  });
  it("skips the middleware on exactly those pages, the landing page and files", () => {
    const skipped = ["/", ...STATIC_PUBLIC, "/guides/japan", "/guides/japan/14-day-itinerary", "/blog/page/2", "/blog/rss.xml", "/icon.png", "/_next/static/x.js"];
    for (const p of skipped) expect(runsMiddleware(p), p).toBe(false);
  });
  it("still runs it where the session matters", () => {
    for (const p of ["/home", "/trips", "/trips/abc/review", "/map", "/account", "/onboarding", "/admin/clicks", "/login", "/signup", "/verify", "/explore", "/share/xyz", "/api/click", "/auth/callback", "/guidesx", "/blogroll"]) expect(runsMiddleware(p), p).toBe(true);
  });
});
