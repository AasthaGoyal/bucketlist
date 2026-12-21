import { describe, expect, it } from "vitest";
import { buildItinerary, dupCategory, ideasFrom } from "@/lib/ai/rules";
import { dedupePlaces, likelyDuplicate, replaceDuplicateRows, sameAddress, similarNames } from "@/lib/ai/dedupe";
import type { Profile } from "@/lib/schemas";
import { LJUBLJANA, ljubljanaFound, vp } from "./fixtures/ljubljana-places";

const profile: Profile = { traveler_types: ["foodie"], interests: ["history"], pace: "balanced", budget_style: "mid" };

// Exactly as saved in the 20 Dec test trip: the same food market in English and Slovene, ~75 m apart,
// one address without the house number, different Google place ids.
const openKitchen = () => vp("Open kitchen", "restaurant", 46.0509987, 14.5072174, { address: "Pogačarjev trg, 1000 Ljubljana, Slovenia", review_count: 114 });
const odprtaKuhna = () => vp("Odprta Kuhna", "restaurant", 46.0511251, 14.5081793, { address: "Pogačarjev trg 1, 1000 Ljubljana, Slovenia", review_count: 1319 });
// Two different restaurants next door to each other.
const sokol = () => vp("Gostilna Sokol", "restaurant", 46.0496, 14.5076, { address: "Ciril-Metodov trg 18, 1000 Ljubljana, Slovenia" });
const julija = () => vp("Julija", "restaurant", 46.0497, 14.5077, { address: "Stari trg 9, 1000 Ljubljana, Slovenia" });

describe("the same place under two names", () => {
  it("treats two listings at the same address next to each other as one place, keeping the one with more reviews", () => {
    expect(likelyDuplicate(openKitchen(), odprtaKuhna(), dupCategory)).toBe(true);
    const { kept, removed } = dedupePlaces([openKitchen(), odprtaKuhna()], dupCategory);
    expect(kept.map((p) => p.name)).toEqual(["Odprta Kuhna"]);
    expect(removed).toHaveLength(1);
  });

  it("never merges two different restaurants just because they're next door", () => {
    expect(likelyDuplicate(sokol(), julija(), dupCategory)).toBe(false);
    expect(dedupePlaces([sokol(), julija()], dupCategory).kept).toHaveLength(2);
  });

  it("keeps two different museums in one building apart (sights need a similar name, not just the address)", () => {
    const natural = vp("Natural History Museum of Slovenia", "museum", 46.0525, 14.5019, { address: "Prešernova cesta 20, 1000 Ljubljana" });
    const national = vp("Narodni muzej Slovenije", "museum", 46.0526, 14.502, { address: "Prešernova cesta 20, 1000 Ljubljana" });
    expect(likelyDuplicate(natural, national, dupCategory)).toBe(false);
  });

  it("needs the same category: a museum and the café in its lobby stay separate", () => {
    const museum = vp("National Gallery", "museum", 46.0529, 14.501, { address: "Prešernova cesta 24, Ljubljana" });
    const cafe = vp("National Gallery Café", "cafe", 46.0529, 14.501, { address: "Prešernova cesta 24, Ljubljana" });
    expect(likelyDuplicate(museum, cafe, dupCategory)).toBe(false);
  });

  it("compares street addresses: a missing house number matches, a different one doesn't", () => {
    expect(sameAddress("Pogačarjev trg, 1000 Ljubljana", "Pogačarjev trg 1, 1000 Ljubljana")).toBe(true);
    expect(sameAddress("Stari trg 9, Ljubljana", "Stari trg 11, Ljubljana")).toBe(false);
    expect(sameAddress("Pogačarjev trg, Ljubljana", "Pogačarjev trg, Ljubljana")).toBe(false); // no number on either side
  });

  it("matches very similar names but not merely related ones", () => {
    expect(similarNames("Café Čokl", "Cafe Cokl")).toBe(true);
    expect(similarNames("Ljubljana Castle", "Ljubljana Castle Funicular")).toBe(true); // only counts if also close + same category
    expect(similarNames("Gostilna Sokol", "Julija")).toBe(false);
  });

  it("plans only one of the pair and fills the gap from places already fetched", () => {
    const found = [...ljubljanaFound().filter((f) => f.place.name !== "Odprta Kuhna"), { interest: "local food", place: odprtaKuhna() }, { interest: "local food", place: openKitchen() }];
    const { itinerary, places } = buildItinerary(profile, { destination: "Ljubljana", days: 3, budget: 1, currency: "NZD", centre: LJUBLJANA }, found);
    const titles = itinerary.days.flatMap((d) => d.activities.map((a) => a.title));
    expect(titles.filter((t) => t === "Open kitchen" || t === "Odprta Kuhna").length).toBeLessThanOrEqual(1);
    expect(titles).not.toContain("Open kitchen");
    // the twin isn't offered under More places either
    const used = new Set(itinerary.days.flatMap((d) => d.activities.map((a) => a.place_id)));
    const ideas = ideasFrom(places, used, 15, LJUBLJANA).map((i) => i.name);
    expect(ideas.filter((n) => n === "Open kitchen" || n === "Odprta Kuhna").length).toBeLessThanOrEqual(used.has(odprtaKuhna().place_id) ? 0 : 1);
    expect(ideas).not.toContain("Open kitchen");
  });
});

describe("no place twice in a trip", () => {
  const row = (p: ReturnType<typeof vp>, day: number) => ({ ...p, title: p.name, category: "food", day_index: day });

  it("swaps a new card that repeats a card staying in the trip (exact place id, e.g. another stop)", () => {
    const burek = vp("Burek Olimpija", "restaurant", 46.056, 14.5035);
    const staying = [{ ...burek, title: burek.name, category: "food", day_index: 0 }];
    const out = replaceDuplicateRows({
      rows: [row(burek, 1), row(sokol(), 1)], staying, pool: [julija()],
      categoryOf: dupCategory, kindOf: () => "food", toItem: (p, was) => ({ ...was, ...p, title: p.name }),
    });
    expect(out.rows.map((r) => r.title)).toEqual(["Julija", "Gostilna Sokol"]);
    expect(out.removed).toEqual([{ dropped: "Burek Olimpija", kept: "Burek Olimpija", added: "Julija" }]);
  });

  it("drops a duplicate when nothing fetched can replace it, and never touches cards staying in the trip", () => {
    const staying = [{ ...odprtaKuhna(), title: "Odprta Kuhna", category: "food", day_index: 0, locked: true }];
    const out = replaceDuplicateRows({
      rows: [row(openKitchen(), 1)], staying, pool: [] as ReturnType<typeof vp>[],
      categoryOf: dupCategory, kindOf: () => "food", toItem: (p, was) => ({ ...was, ...p }),
    });
    expect(out.rows).toHaveLength(0);
    expect(staying).toHaveLength(1);
  });
});
