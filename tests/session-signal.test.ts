import { describe, expect, it } from "vitest";
import { SIGNED_IN_SCRIPT, hasAuthCookie } from "@/lib/session-signal";

describe("signed-in cookie check", () => {
  it("finds Supabase's session cookie, whole or in chunks", () => {
    expect(hasAuthCookie("sb-abcd1234-auth-token=base64-eyJ")).toBe(true);
    expect(hasAuthCookie("_ga=GA1.1; sb-abcd1234-auth-token.0=base64-eyJ; sb-abcd1234-auth-token.1=xyz")).toBe(true);
  });
  it("ignores other cookies, the sign-in code verifier and empty values", () => {
    expect(hasAuthCookie("")).toBe(false);
    expect(hasAuthCookie("_ga=GA1.1; bl_src=youtube")).toBe(false);
    expect(hasAuthCookie("sb-abcd1234-auth-token-code-verifier=abc")).toBe(false);
    expect(hasAuthCookie("sb-abcd1234-auth-token=; _ga=1")).toBe(false);
    expect(hasAuthCookie("xsb-abcd1234-auth-token=abc")).toBe(false);
  });
  const run = (cookie: string, pathname = "/guides/japan") => {
    const attrs: Record<string, string> = {};
    const went: string[] = [];
    const document = { cookie, documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } };
    const location = { pathname, replace: (to: string) => went.push(to) };
    new Function("document", "location", SIGNED_IN_SCRIPT)(document, location);
    return { marked: "data-signed-in" in attrs, went };
  };
  it("the <head> script marks the page only when that cookie is there", () => {
    expect(run("sb-abcd1234-auth-token=base64-eyJ")).toEqual({ marked: true, went: [] });
    expect(run("_ga=GA1.1")).toEqual({ marked: false, went: [] });
  });
  it("sends signed-in visitors from the landing page to /home, and nobody else", () => {
    expect(run("sb-abcd1234-auth-token=base64-eyJ", "/").went).toEqual(["/home"]);
    expect(run("_ga=GA1.1", "/").went).toEqual([]);
    expect(run("sb-abcd1234-auth-token=base64-eyJ", "/guides").went).toEqual([]);
  });
});
