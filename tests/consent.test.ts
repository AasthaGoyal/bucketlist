import { describe, expect, it } from "vitest";
import { CONSENT_DEFAULT_JS, EUROPE_COUNTRIES, consentFromCookie, consentState, googleConsent, inEuropeTimeZone } from "@/lib/consent";
import { gaBootstrap } from "@/lib/analytics";

describe("who is asked", () => {
  it("asks visitors in European time zones, the UK and Switzerland included", () => {
    for (const tz of ["Europe/London", "Europe/Berlin", "Europe/Zurich", "Europe/Dublin", "Atlantic/Canary", "Atlantic/Reykjavik", "Arctic/Longyearbyen"]) expect(inEuropeTimeZone(tz), tz).toBe(true);
  });
  it("doesn't ask anyone else", () => {
    for (const tz of ["Pacific/Auckland", "Australia/Sydney", "Asia/Kolkata", "America/New_York", "Atlantic/Bermuda", "", null, undefined]) expect(inEuropeTimeZone(tz), String(tz)).toBe(false);
  });
  it("knows the European countries by IP for the middleware", () => {
    for (const c of ["DE", "FR", "GB", "CH", "NO", "IE"]) expect(EUROPE_COUNTRIES.has(c)).toBe(true);
    for (const c of ["NZ", "AU", "IN", "US", ""]) expect(EUROPE_COUNTRIES.has(c)).toBe(false);
  });
});

describe("the stored choice", () => {
  it("reads granted or denied, and nothing else", () => {
    expect(consentFromCookie("_ga=1; bl_consent=granted")).toBe("granted");
    expect(consentFromCookie("bl_consent=denied; _ga=1")).toBe("denied");
    expect(consentFromCookie("bl_consent=yes")).toBeNull();
    expect(consentFromCookie("xbl_consent=granted")).toBeNull();
    expect(consentFromCookie("")).toBeNull();
  });
  it("is pending in Europe until chosen, granted elsewhere, and a choice always wins", () => {
    expect(consentState("", "Europe/Paris")).toBe("pending");
    expect(consentState("", "Pacific/Auckland")).toBe("granted");
    expect(consentState("bl_consent=granted", "Europe/Paris")).toBe("granted");
    expect(consentState("bl_consent=denied", "Pacific/Auckland")).toBe("denied");
  });
});

describe("Google Analytics consent default", () => {
  const run = (cookie: string, timeZone: string) => {
    const Intl = { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }) };
    return new Function("document", "Intl", `${CONSENT_DEFAULT_JS};return g`)({ cookie }, Intl) as string;
  };
  it("the inline script follows the same rules", () => {
    expect(run("", "Europe/London")).toBe("denied");
    expect(run("", "Pacific/Auckland")).toBe("granted");
    expect(run("bl_consent=granted", "Europe/London")).toBe("granted");
    expect(run("bl_consent=denied", "Asia/Kolkata")).toBe("denied");
  });
  it("is set before GA is configured", () => {
    const js = gaBootstrap("G-ED27J082FY");
    expect(js.indexOf("gtag('consent','default'")).toBeGreaterThan(-1);
    expect(js.indexOf("gtag('consent','default'")).toBeLessThan(js.indexOf("gtag('config'"));
  });
  it("sets every Consent Mode field alike", () => {
    expect(googleConsent(false)).toEqual({ analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    expect(Object.values(googleConsent(true)).every((v) => v === "granted")).toBe(true);
  });
});
