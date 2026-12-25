import { describe, expect, it } from "vitest";
import { isSignedOutOnly, isStaticPublic, needsSignIn } from "@/lib/route-access";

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
  it("sends signed-in visitors from the landing page only, not every page", () => {
    expect(isSignedOutOnly("/")).toBe(true);
    for (const p of ["/guides", "/guides/japan", "/blog", "/explore", "/privacy"]) expect(isSignedOutOnly(p)).toBe(false);
  });
});

describe("isStaticPublic", () => {
  it("skips the sign-in check on cached public pages", () => {
    for (const p of ["/guides", "/guides/japan", "/guides/japan/14-day-itinerary", "/blog", "/blog/some-post", "/privacy", "/robots.txt", "/sitemap.xml"]) expect(isStaticPublic(p)).toBe(true);
  });
  it("keeps it on private pages, sign-in pages, API calls and pages that read the user", () => {
    for (const p of ["/", "/home", "/trips/abc", "/login", "/api/click", "/explore", "/share/xyz", "/guidesx", "/admin/clicks"]) expect(isStaticPublic(p)).toBe(false);
  });
});
