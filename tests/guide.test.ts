import { describe, expect, it } from "vitest";
import world from "world-atlas/countries-110m.json";
import { COUNTRIES } from "@/lib/guide/destinations";
import { countryByMapCode, flag, getGuide, hitDailyUsd, hitDays, searchGuide } from "@/lib/guide/search";

const mapIds = new Set((world as { objects: { countries: { geometries: { id?: string }[] } } }).objects.countries.geometries.map((g) => g.id));
const TOO_SMALL_FOR_MAP = new Set(["SG", "MV"]);

describe("guide data", () => {
  it("every country code matches the world map (except tiny island states)", () => {
    const missing = COUNTRIES.filter((c) => !TOO_SMALL_FOR_MAP.has(c.iso2) && !mapIds.has(c.code)).map((c) => `${c.name}:${c.code}`);
    expect(missing).toEqual([]);
  });

  it("has sane budgets and days", () => {
    for (const c of COUNTRIES) {
      const [b, m, l] = c.dailyUsd;
      expect(b < m && m < l, c.name).toBe(true);
      expect(c.days.min <= c.days.ideal && c.days.ideal <= c.days.max, c.name).toBe(true);
      expect(c.highlights.length, c.name).toBeGreaterThan(0);
      c.busy.forEach((m2) => expect(m2 >= 0 && m2 <= 11, c.name).toBe(true));
    }
  });

  it("has unique ids", () => {
    const ids = COUNTRIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("guide search", () => {
  it("finds countries by name and alias", () => {
    expect(searchGuide("switzerland")[0].id).toBe("switzerland");
    expect(searchGuide("swiss")[0].id).toBe("switzerland");
    expect(searchGuide("italia")[0].id).toBe("italy");
  });

  it("finds cities, ignoring accents and case", () => {
    expect(searchGuide("paris")[0].id).toBe("france/paris");
    expect(searchGuide("zurich")[0].id).toBe("switzerland/zurich");
    expect(searchGuide("Reykjavik")[0].id).toBe("iceland/reykjavik");
  });

  it("ranks the country before its places on a tie", () => {
    const ids = searchGuide("ital").map((h) => h.id);
    expect(ids[0]).toBe("italy");
  });

  it("uses city price overrides and derives city days", () => {
    const paris = getGuide("france/paris")!;
    expect(hitDailyUsd(paris)[1]).toBe(230); // Paris override, pricier than France's 190
    expect(hitDays(paris).ideal).toBe(3);
  });

  it("looks up countries from the map and builds flags", () => {
    expect(countryByMapCode("756")?.name).toBe("Switzerland");
    expect(flag("CH")).toBe("🇨🇭");
  });
});
