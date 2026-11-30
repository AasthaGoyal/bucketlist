import { describe, expect, it } from "vitest";
import { affiliateUrl, carsUrl, flightsUrl, goCityUrl, kkdayUrl, pickPartner, pickPartners, placeKey, welcomePickup } from "@/lib/affiliates";

// the user's Travelpayouts links, with the destination page swapped for a placeholder (u= encoded once)
const TP = (campaign: number, p: number, ph: string) => `https://tp.media/r?campaign_id=${campaign}&marker=813212&p=${p}&trs=608005&u={${ph}}`;
const ENV = {
  AFFILIATE_KLOOK_URL: "https://tp.media/r?campaign_id=137&marker=813212&p=4110&trs=608005&u=https%3A%2F%2Fwww.klook.com%2Fen-US%2Fsearch%2Fresult%2F%3Fquery%3D{query:twice}",
  AFFILIATE_KKDAY_URL: TP(633, 9074, "kkdayUrl"),
  AFFILIATE_ECONOMYBOOKINGS_URL: TP(10, 2018, "carsUrl"),
  AFFILIATE_WELCOMEPICKUPS_URL: TP(627, 8919, "welcomeUrl"),
  AFFILIATE_AVIASALES_URL: TP(100, 4114, "flightsUrl"),
  AFFILIATE_GOCITY_URL: TP(62, 1942, "gocityUrl"),
};
const on = ["klook", "kkday", "economybookings", "welcomepickups", "aviasales", "gocity"];
const target = (u: string | null) => (u ? new URL(u).searchParams.get("u") : null);

describe("place lookups", () => {
  it("matches guide places by name or alias, any case/accents", () => {
    expect(placeKey("Japan", "kyoto")).toBe("japan|Kyoto");
    expect(placeKey("Spain", "San Sebastian")).toBe("spain|San Sebastián");
    expect(placeKey("Japan", "Atlantis")).toBeNull();
    expect(placeKey("Narnia", "Kyoto")).toBeNull();
  });
  it("KKday only where its destination page exists", () => {
    expect(kkdayUrl({ city: "Kyoto", country: "Japan" })).toBe("https://www.kkday.com/en/destination/jp-kyoto");
    expect(kkdayUrl({ city: "Nara", country: "Japan" })).toBe("https://www.kkday.com/en/destination/jp-nara-prefecture");
    expect(kkdayUrl({ city: "Koh Samui", country: "Thailand" })).toBeNull();
  });
  it("Welcome Pickups uses the nearest covered airport city", () => {
    expect(welcomePickup({ city: "Tokyo", country: "Japan" })).toEqual({ url: "https://www.welcomepickups.com/tokyo/", city: "Tokyo" });
    expect(welcomePickup({ city: "Amalfi Coast", country: "Italy" })).toEqual({ url: "https://www.welcomepickups.com/naples/", city: "Naples" });
    expect(welcomePickup({ city: "Kyoto", country: "Japan" })).toBeNull();
  });
  it("Go City only in the cities it sells (no Japan)", () => {
    expect(goCityUrl({ city: "Rome", country: "Italy" })).toBe("https://gocity.com/en/rome");
    expect(goCityUrl({ city: "Tokyo", country: "Japan" })).toBeNull();
  });
  it("car hire: the town's page, else the country's", () => {
    expect(carsUrl({ city: "Queenstown", country: "New Zealand" })).toBe("https://www.economybookings.com/car-rental/oceania/new-zealand/queenstown");
    expect(carsUrl({ city: "Coromandel", country: "New Zealand" })).toBe("https://www.economybookings.com/car-rental/oceania/new-zealand");
    expect(carsUrl({ city: "Male", country: "Maldives" })).toBeNull();
  });
  it("flights: home → destination on the start date, future dates only", () => {
    const today = new Date("2026-11-30T00:00:00Z");
    expect(flightsUrl({ from: "New Zealand", to: "Japan", checkIn: "2027-03-15" }, today)).toBe("https://www.aviasales.com/search/AKL1503TYO1");
    expect(flightsUrl({ from: "New Zealand", to: "Japan", checkIn: "2026-01-01" }, today)).toBeNull();
    expect(flightsUrl({ from: "Japan", to: "Japan", checkIn: "2027-03-15" }, today)).toBeNull();
    expect(flightsUrl({ from: null, to: "Japan", checkIn: "2027-03-15" }, today)).toBeNull();
    expect(flightsUrl({ from: "Atlantis", to: "Japan", checkIn: "2027-03-15" }, today)).toBeNull();
  });
});

describe("Travelpayouts links", () => {
  it("each lands on the checked page", () => {
    expect(target(affiliateUrl("kkday", { city: "Kyoto", country: "Japan" }, ENV))).toBe("https://www.kkday.com/en/destination/jp-kyoto");
    expect(target(affiliateUrl("economybookings", { city: "Auckland", country: "New Zealand" }, ENV))).toBe(
      "https://www.economybookings.com/car-rental/oceania/new-zealand/auckland",
    );
    expect(target(affiliateUrl("welcomepickups", { city: "Tokyo", country: "Japan" }, ENV))).toBe("https://www.welcomepickups.com/tokyo/");
    expect(target(affiliateUrl("gocity", { city: "Paris", country: "France" }, ENV))).toBe("https://gocity.com/en/paris");
    expect(affiliateUrl("kkday", { city: "Kyoto", country: "Japan" }, ENV)).toContain("campaign_id=633&marker=813212&p=9074");
  });
  it("never links where the partner has no page", () => {
    expect(affiliateUrl("kkday", { city: "Koh Samui", country: "Thailand" }, ENV)).toBeNull();
    expect(affiliateUrl("gocity", { city: "Tokyo", country: "Japan" }, ENV)).toBeNull();
  });
});

describe("picking", () => {
  it("Asia: Klook first, KKday as the second tour site where it has the city", () => {
    expect(pickPartners("tours", "japan", on, { city: "Kyoto", country: "Japan" }).map((p) => p.id)).toEqual(["klook", "kkday"]);
    expect(pickPartners("tours", "asia", on, { city: "Koh Samui", country: "Thailand" }).map((p) => p.id)).toEqual(["klook"]);
  });
  it("new kinds only show where they have a page", () => {
    expect(pickPartner("passes", "europe", on, { city: "Rome", country: "Italy" })?.id).toBe("gocity");
    expect(pickPartner("passes", "japan", on, { city: "Tokyo", country: "Japan" })).toBeNull();
    expect(pickPartner("transfers", "japan", on, { city: "Kyoto", country: "Japan" })).toBeNull();
    expect(pickPartner("cars", "other", on, { city: "Queenstown", country: "New Zealand" })?.id).toBe("economybookings");
  });
});
