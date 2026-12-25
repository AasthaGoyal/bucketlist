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
  it("the <head> script marks the page only when that cookie is there", () => {
    const run = (cookie: string) => {
      const attrs: Record<string, string> = {};
      const document = { cookie, documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } };
      new Function("document", SIGNED_IN_SCRIPT)(document);
      return "data-signed-in" in attrs;
    };
    expect(run("sb-abcd1234-auth-token=base64-eyJ")).toBe(true);
    expect(run("_ga=GA1.1")).toBe(false);
  });
});
