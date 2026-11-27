import { describe, expect, it } from "vitest";
import { buildPassport, firstNameOf, passportHeadline, type PassportRow } from "@/lib/passport";

const row = (code: string, name: string, status: PassportRow["status"], place: string | null = null): PassportRow => ({
  country_code: code, country_name: name, place_name: place, status,
});

const rows = [
  row("392", "Japan", "visited"),
  row("380", "Italy", "visited"),
  row("392", "Japan", "visited", "Kyoto"), // a place inside a country: not a stamp
  row("604", "Peru", "want"),
  row("352", "Iceland", "want"),
  row("554", "New Zealand", "want"),
  row("124", "Canada", "want"),
];

describe("travel passport", () => {
  it("counts visited countries only, with flags and the share of the world", () => {
    const p = buildPassport(rows, "Aastha Goyal", 20);
    expect(p.count).toBe(2);
    expect(p.pct).toBe(1);
    expect(p.stamps).toEqual([{ flag: "🇯🇵", name: "Japan" }, { flag: "🇮🇹", name: "Italy" }]);
    expect(p.more).toBe(0);
  });

  it("shows up to 3 dream countries as 'next up'", () => {
    expect(buildPassport(rows, null, 20).nextUp).toEqual(["Peru", "Iceland", "New Zealand"]);
  });

  it("keeps the last slot for '+N more' when there are too many stamps", () => {
    const many = Array.from({ length: 25 }, (_, i) => row(String(i), `Country ${i}`, "visited"));
    const p = buildPassport(many, null, 12);
    expect(p.stamps).toHaveLength(11);
    expect(p.more).toBe(14);
    expect(p.count).toBe(25);
    expect(buildPassport(many.slice(0, 12), null, 12).more).toBe(0);
  });

  it("uses the first name only, or 'I've visited' without one", () => {
    expect(firstNameOf("  Aastha   Goyal ")).toBe("Aastha");
    expect(firstNameOf("")).toBeNull();
    expect(passportHeadline({ firstName: "Aastha" })).toBe("Aastha has visited");
    expect(passportHeadline({ firstName: null })).toBe("I've visited");
  });

  it("falls back to a globe for countries outside the guide", () => {
    expect(buildPassport([row("999", "Somewhere", "visited")], null, 20).stamps[0].flag).toBe("🌍");
  });
});
