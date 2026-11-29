import { describe, expect, it } from "vitest";
import {
  affiliateUrl, allowedProductUrl, areaOf, contextFromQuery, enabledPartnerIds, fillTemplate, outHref, outHrefForUrl, pickPartner, stopDates,
} from "@/lib/affiliates";

const ENV = {
  AFFILIATE_BOOKING_URL: "https://www.booking.com/searchresults.html?ss={city}&checkin={checkIn}&checkout={checkOut}&aid=123",
  AFFILIATE_AGODA_URL: "https://www.agoda.com/search?city={city}&cid=9",
  AFFILIATE_KLOOK_URL: "https://www.klook.com/search?query={query}&aid=1",
  AFFILIATE_GETYOURGUIDE_URL: "https://www.getyourguide.com/s/?q={city}&partner_id=X",
  AFFILIATE_JRPASS_URL: "https://www.jrpass.com/?a=1",
  AFFILIATE_TRAINLINE_URL: "https://www.thetrainline.com/book/results?origin={from}&destination={to}",
  BAD: "not a url",
};

describe("switched off without IDs", () => {
  it("no env vars → nothing enabled and no URLs", () => {
    expect(enabledPartnerIds({})).toEqual([]);
    expect(affiliateUrl("booking", { city: "Kyoto" }, {})).toBeNull();
    expect(pickPartner("hotel", "japan", [])).toBeNull();
  });
  it("ignores values that aren't https links", () => {
    expect(enabledPartnerIds({ AFFILIATE_BOOKING_URL: "123456" })).toEqual([]);
    expect(enabledPartnerIds({ AFFILIATE_BOOKING_URL: "http://x.com" })).toEqual([]);
  });
});

describe("deep links", () => {
  it("fills and encodes placeholders", () => {
    expect(affiliateUrl("booking", { city: "São Paulo", checkIn: "2027-04-02", checkOut: "2027-04-05" }, ENV)).toBe(
      "https://www.booking.com/searchresults.html?ss=S%C3%A3o%20Paulo&checkin=2027-04-02&checkout=2027-04-05&aid=123",
    );
  });
  it("missing values become empty, query falls back to the city", () => {
    expect(fillTemplate("https://x.com/?a={checkIn}&q={query}&z={nope}", { city: "Kyoto" })).toBe("https://x.com/?a=&q=Kyoto&z=");
  });
  it("can't inject extra parameters", () => {
    expect(affiliateUrl("getyourguide", { city: "Rome&partner_id=EVIL" }, ENV)).toContain("Rome%26partner_id%3DEVIL");
  });
});

describe("picking the partner", () => {
  const on = enabledPartnerIds(ENV);
  it("prefers the regional specialist", () => {
    expect(pickPartner("hotel", "asia", on)?.id).toBe("agoda");
    expect(pickPartner("hotel", "europe", on)?.id).toBe("booking");
    expect(pickPartner("tours", "japan", on)?.id).toBe("klook");
    expect(pickPartner("tours", "europe", on)?.id).toBe("getyourguide");
  });
  it("never offers a partner outside its area", () => {
    expect(pickPartner("transport", "japan", on)?.id).toBe("jrpass");
    expect(pickPartner("transport", "europe", on)?.id).toBe("trainline");
    expect(pickPartner("transport", "other", on)).toBeNull();
  });
  it("knows the areas", () => {
    expect(areaOf("JP")).toBe("japan");
    expect(areaOf("th")).toBe("asia");
    expect(areaOf("CH")).toBe("europe");
    expect(areaOf("NZ")).toBe("other");
    expect(areaOf(null)).toBe("other");
  });
});

describe("/api/out links", () => {
  it("round-trips the context and never contains the template", () => {
    const href = outHref("booking", { city: "Kyoto", country: "Japan", checkIn: "2027-04-02" }, "/guides/japan");
    expect(href.startsWith("/api/out?p=booking")).toBe(true);
    expect(href).not.toContain("aid=");
    const q = new URL(href, "https://x").searchParams;
    expect(contextFromQuery(q)).toEqual({ city: "Kyoto", country: "Japan", checkIn: "2027-04-02" });
    expect(q.get("page")).toBe("/guides/japan");
  });
  it("product links only for the partner's own site", () => {
    expect(allowedProductUrl("viator", "https://www.viator.com/tours/Kyoto/x/d332-1?pid=P1")).toContain("viator.com");
    expect(allowedProductUrl("viator", "https://evil.com/?viator.com")).toBeNull();
    expect(allowedProductUrl("viator", "https://viator.com.evil.com/")).toBeNull();
    expect(allowedProductUrl("viator", "http://www.viator.com/")).toBeNull();
    expect(allowedProductUrl("booking", "https://www.viator.com/")).toBeNull();
    expect(outHrefForUrl("viator", "https://www.viator.com/a?b=1", "/trips/itinerary")).toContain("&u=https%3A%2F%2Fwww.viator.com%2Fa%3Fb%3D1");
  });
});

describe("stop dates", () => {
  it("offsets check-in by earlier stops' days", () => {
    expect(stopDates("2027-04-01", 3, 2)).toEqual({ checkIn: "2027-04-04", checkOut: "2027-04-06" });
    expect(stopDates(null, 0, 2)).toEqual({ checkIn: null, checkOut: null });
  });
});
