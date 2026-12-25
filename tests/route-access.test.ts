import { describe, expect, it } from "vitest";
import { isSignedOutOnly, needsSignIn } from "@/lib/route-access";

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
