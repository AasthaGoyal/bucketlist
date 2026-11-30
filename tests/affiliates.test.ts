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

describe("Travelpayouts links", () => {
  const TP = {
    AFFILIATE_KLOOK_URL: "https://tp.media/r?campaign_id=137&marker=813212&p=4110&trs=608005&u=https%3A%2F%2Fwww.klook.com%2Fen-US%2Fsearch%2Fresult%2F%3Fquery%3D{query:twice}",
    AFFILIATE_AIRALO_URL: "https://tp.media/r?campaign_id=541&marker=813212&p=8310&trs=608005&u=https%3A%2F%2Fwww.airalo.com%2F{airaloSlug:twice}-esim",
    AFFILIATE_TIQETS_URL: "https://tp.media/r?campaign_id=89&marker=813212&p=2074&trs=608005&u={tiqetsUrl}",
  };
  const on = enabledPartnerIds(TP);
  const target = (url: string | null) => new URL(url!).searchParams.get("u");

  it("Klook: the brand page decodes to a search for the city, even with spaces and accents", () => {
    expect(target(affiliateUrl("klook", { city: "Kyoto" }, TP))).toBe("https://www.klook.com/en-US/search/result/?query=Kyoto");
    const u = new URL(target(affiliateUrl("klook", { city: "Ha Long Bay" }, TP))!);
    expect(u.searchParams.get("query")).toBe("Ha Long Bay");
  });
  it("Airalo: only countries with a checked page", () => {
    expect(target(affiliateUrl("airalo", { country: "Japan" }, TP))).toBe("https://www.airalo.com/japan-esim");
    expect(target(affiliateUrl("airalo", { country: "United Kingdom" }, TP))).toBe("https://www.airalo.com/united-kingdom-esim");
    expect(target(affiliateUrl("airalo", { country: "Czechia" }, TP))).toBe("https://www.airalo.com/czech-republic-esim");
    expect(affiliateUrl("airalo", { country: "Narnia" }, TP)).toBeNull();
    expect(pickPartner("esim", "other", on, { country: "Narnia" })).toBeNull();
  });
  it("Tiqets: only cities on Tiqets' own list", () => {
    expect(target(affiliateUrl("tiqets", { city: "Rome" }, TP))).toBe("https://www.tiqets.com/en/rome-attractions-c71631/");
    expect(target(affiliateUrl("tiqets", { city: "Paris" }, TP))).toBe("https://www.tiqets.com/en/things-to-do-in-paris-c66746/");
    expect(target(affiliateUrl("tiqets", { city: "New York City" }, TP))).toBe("https://www.tiqets.com/en/new-york-attractions-c260932/");
    expect(affiliateUrl("tiqets", { city: "Hallstatt" }, TP)).toBeNull();
  });
  it("tours: Tiqets in Europe where it has the city, Klook otherwise", () => {
    expect(pickPartner("tours", "europe", on, { city: "Rome" })?.id).toBe("tiqets");
    expect(pickPartner("tours", "europe", on, { city: "Hallstatt" })?.id).toBe("klook");
    expect(pickPartner("tours", "japan", on, { city: "Kyoto" })?.id).toBe("klook");
    expect(pickPartner("tours", "other", on, { city: "Queenstown" })?.id).toBe("tiqets");
  });
  it("pending partners stay off without a link", () => {
    for (const id of ["getyourguide", "booking", "agoda", "tripcom", "omio", "12go", "hostelworld", "economybookings"]) expect(on).not.toContain(id);
  });
});
