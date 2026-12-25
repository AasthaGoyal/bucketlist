import { describe, expect, it } from "vitest";
import { AIRPORT_MIN, applyLive, chooseDefault, chosenOption, everydayOptions, legBetween, legTime, parseSbbDuration, railPassTips, sbbStationName, scenicOptions, type LegPlace } from "@/lib/transport";

const P = (name: string, lat: number, lng: number, iso2: string): LegPlace => ({ name, lat, lng, iso2 });
const lucerne = P("Lucerne", 47.05, 8.309, "CH");
const interlaken = P("Interlaken", 46.686, 7.863, "CH");
const zermatt = P("Zermatt", 46.02, 7.749, "CH");
const stmoritz = P("St. Moritz", 46.498, 9.838, "CH");
const zurich = P("Zurich", 47.377, 8.54, "CH");
const paris = P("Paris", 48.857, 2.352, "FR");
const rome = P("Rome", 41.903, 12.496, "IT");
const athens = P("Athens", 37.984, 23.728, "GR");
const santorini = P("Santorini", 36.393, 25.461, "GR");
const naxos = P("Naxos", 37.105, 25.376, "GR");

describe("scenic routes", () => {
  it("Lucerne → Interlaken suggests the Luzern–Interlaken Express", () => {
    const o = scenicOptions(lucerne, interlaken);
    expect(o[0].title).toBe("Luzern–Interlaken Express");
    expect(o[0].durationMin).toBeGreaterThan(90);
    expect(o[0].durationMin).toBeLessThan(130);
  });
  it("Zermatt → St. Moritz suggests the Glacier Express (full route)", () => {
    const o = scenicOptions(zermatt, stmoritz);
    expect(o.map((x) => x.routeId)).toContain("glacier-express");
    expect(o.find((x) => x.routeId === "glacier-express")!.durationMin).toBe(480);
  });
  it("works in reverse and for a section of a route", () => {
    expect(scenicOptions(interlaken, lucerne)[0].routeId).toBe("luzern-interlaken");
    const chur = P("Chur", 46.853, 9.529, "CH");
    const section = scenicOptions(zermatt, chur).find((x) => x.routeId === "glacier-express")!;
    expect(section.title).toContain("section");
    expect(section.durationMin).toBeLessThan(480);
  });
  it("finds nothing scenic between unrelated places", () => {
    expect(scenicOptions(paris, rome)).toHaveLength(0);
  });
});

describe("everyday options", () => {
  it("Paris → Zurich is a train of roughly 4 hours", () => {
    const o = everydayOptions(paris, zurich)[0];
    expect(["highspeed", "train"]).toContain(o.kind);
    expect(o.durationMin).toBeGreaterThan(180);
    expect(o.durationMin).toBeLessThan(330);
  });
  it("Rome → Athens is a flight", () => {
    expect(everydayOptions(rome, athens)[0].kind).toBe("flight");
  });
  it("Santorini → Naxos is a ferry", () => {
    expect(everydayOptions(santorini, naxos)[0].kind).toBe("ferry");
  });
});

describe("choosing", () => {
  it("picks scenic when it's not much slower, fastest when it is (unless they love views)", () => {
    const short = legBetween(lucerne, interlaken);
    expect(chosenOption(short).kind).toBe("scenic");
    const long = legBetween(zermatt, stmoritz);
    expect(chosenOption(long).kind).not.toBe("scenic");
    expect(chooseDefault(long.options, ["viewpoints"])).toBe("scenic:glacier-express");
  });
  it("suggests a Swiss Travel Pass for 3+ Swiss train legs", () => {
    const legs = [legBetween(zurich, lucerne), legBetween(lucerne, interlaken), legBetween(interlaken, zermatt)];
    expect(railPassTips(legs).map((t) => t.iso2)).toContain("CH");
    expect(railPassTips(legs.slice(0, 1))).toHaveLength(0);
  });
});

describe("live Swiss timetable", () => {
  it("uses official station names", () => {
    expect(sbbStationName("Lucerne")).toBe("Luzern");
    expect(sbbStationName("Interlaken")).toBe("Interlaken Ost");
    expect(sbbStationName("Somewhere")).toBe("Somewhere");
  });
  it("parses durations", () => {
    expect(parseSbbDuration("00d01:48:00")).toBe(108);
    expect(parseSbbDuration("01d02:00:00")).toBe(1560);
  });
  it("applies live times, but ignores matches at the wrong station", () => {
    const leg = legBetween(zurich, lucerne);
    const live = { durationMin: 41, changes: 0, categories: ["IR"], fromStation: { lat: 47.378, lng: 8.54 }, toStation: { lat: 47.05, lng: 8.31 } };
    const t = applyLive(leg, live).options.find((o) => o.kind === "train")!;
    expect(t).toMatchObject({ durationMin: 41, changes: 0, live: true });
    const wrong = { ...live, toStation: { lat: 46.68, lng: 6.8 } }; // "Lucens"
    expect(applyLive(leg, wrong).options.find((o) => o.kind === "train")!.live).toBe(false);
  });
});

describe("verified legs and station matching", () => {
  const P = (name: string, lat: number, lng: number, iso2: string): LegPlace => ({ name, lat, lng, iso2 });
  const kyoto = P("Kyoto", 35.0116, 135.7681, "JP");
  const nara = P("Nara", 34.685, 135.805, "JP");
  const osaka = P("Osaka", 34.6937, 135.5023, "JP");
  const hakone = P("Hakone", 35.232, 139.107, "JP");
  const tokyo = P("Tokyo", 35.6762, 139.6503, "JP");

  it("a named train only matches places that are its stations, not places near them", () => {
    expect(scenicOptions(kyoto, nara)).toHaveLength(0); // Nara is 28 km from Shin-Osaka but not on the Shinkansen
    expect(scenicOptions(tokyo, hakone)).toHaveLength(0); // Hakone isn't Odawara
    expect(scenicOptions(kyoto, osaka)[0]?.routeId).toBe("tokaido-shinkansen");
  });

  it("verified overrides replace every estimate and carry their source", () => {
    const leg = legBetween(kyoto, nara);
    expect(leg.options.every((o) => o.verified?.sources.length)).toBe(true);
    expect(leg.options.map((o) => [o.durationMin, o.priceLocal])).toEqual([[35, "¥1,280"], [45, "¥720"]]);
    expect(new Set(leg.options.map((o) => o.id)).size).toBe(2);
    const amalfi = legBetween(P("Rome", 41.9, 12.5, "IT"), P("Amalfi Coast", 40.634, 14.602, "IT"));
    expect(chosenOption(amalfi).durationMin).toBe(210);
    expect(amalfi.options.some((o) => !o.verified)).toBe(false);
    const back = legBetween(P("Amalfi Coast", 40.634, 14.602, "IT"), P("Rome", 41.9, 12.5, "IT"));
    expect(chosenOption(back).title).toMatch(/^Travelmar ferry from Amalfi/);
  });
});


describe("flight times: in the air and door to door", () => {
  it("every direct flight's door-to-door time is its flight time plus the airport allowance", async () => {
    const { KNOWN_LEGS } = await import("@/lib/known-legs");
    const flights = KNOWN_LEGS.flatMap((l) => l.options).filter((o) => o.airMin !== undefined);
    expect(flights.length).toBeGreaterThanOrEqual(8);
    for (const o of flights) expect(o.durationMin, o.title).toBe(o.airMin! + AIRPORT_MIN);
    // every option titled "Direct flight" says how long the flight itself is
    for (const o of KNOWN_LEGS.flatMap((l) => l.options).filter((o) => o.title.startsWith("Direct flight"))) expect(o.airMin, o.title).toBeDefined();
  });
  it("the New Zealand flights checked on 25 Dec", async () => {
    const { knownLeg } = await import("@/lib/known-legs");
    const air = (a: string, b: string) => knownLeg(a, b)!.options.find((o) => o.kind === "flight")!.airMin;
    expect(air("Auckland", "Queenstown")).toBe(115);
    expect(air("Wellington", "Queenstown")).toBe(85);
    expect(air("Rotorua", "Wellington")).toBe(75);
  });
  it("shows both numbers for flights, one for everything else", () => {
    expect(legTime({ durationMin: 265, airMin: 115 })).toBe("1h 55m flight, 4h 25m door to door");
    expect(legTime({ durationMin: 225, airMin: 75, fromOnly: true })).toBe("from 1h 15m flight, 3h 45m door to door");
    expect(legTime({ durationMin: 108 })).toBe("1h 48m");
  });
});
