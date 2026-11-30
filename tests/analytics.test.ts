import { describe, expect, it } from "vitest";
import { affiliateClickParams, gaBootstrap, gaMeasurementId, track } from "@/lib/analytics";

describe("affiliateClickParams", () => {
  it("reads partner and page from an /api/out link", () => {
    expect(affiliateClickParams("/api/out?p=klook&q=Kyoto&page=%2Fguides%2Fjapan")).toEqual({ partner: "klook", page: "/guides/japan" });
  });
  it("ignores other links", () => {
    expect(affiliateClickParams("/guides/japan")).toBeNull();
    expect(affiliateClickParams("https://www.klook.com/?p=klook")).toBeNull();
    expect(affiliateClickParams("/api/out?page=%2F")).toBeNull();
  });
});

describe("gaMeasurementId", () => {
  it("accepts a GA4 ID (trimmed, any case)", () => {
    expect(gaMeasurementId(" g-ed27j082fy ")).toBe("G-ED27J082FY");
  });
  it("is off when unset or malformed (it goes into an inline script)", () => {
    expect(gaMeasurementId(undefined)).toBeNull();
    expect(gaMeasurementId("")).toBeNull();
    expect(gaMeasurementId("UA-123")).toBeNull();
    expect(gaMeasurementId("G-ABC');alert(1);//")).toBeNull();
  });
  it("bootstrap configures that ID", () => {
    expect(gaBootstrap("G-ED27J082FY")).toContain("gtag('config','G-ED27J082FY')");
  });
});

describe("track", () => {
  it("is a no-op on the server / when GA is off", () => {
    expect(() => track("pin_saved")).not.toThrow();
  });
});
