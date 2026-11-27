/** The shareable travel passport: who, how many countries, which stamps, what's next. Pure, so it's unit-tested. */
import { countryByMapCode, flag } from "./guide/search";

export const TOTAL_COUNTRIES = 195;

/** Same colours as the stamps on the map page (components/postcard/Stamp.tsx), as plain hex for the image. */
export const STAMP_COLORS = ["#dd4311", "#0b3a7e", "#36730d", "#c46a00", "#1b6fb8"];
export const STAMP_TILTS = [-6, 4, -2, 7, -4];

export type PassportRow = { country_code: string; country_name: string; place_name: string | null; status: "want" | "visited" };
export type PassportStamp = { flag: string; name: string };
export type Passport = {
  firstName: string | null;
  count: number;
  pct: number;
  stamps: PassportStamp[];
  more: number;
  nextUp: string[];
};

function flagFor(code: string) {
  const g = countryByMapCode(code);
  return g ? flag(g.iso2) : "🌍";
}

export function firstNameOf(name: string | null | undefined): string | null {
  const first = (name ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, 20) : null;
}

/** `max` = how many stamps fit; when there are more, the last slot becomes "+N more". */
export function buildPassport(rows: PassportRow[], name: string | null | undefined, max: number): Passport {
  const countries = rows.filter((r) => !r.place_name);
  const visited = countries.filter((r) => r.status === "visited");
  const overflow = visited.length > max;
  const shown = overflow ? visited.slice(0, max - 1) : visited;
  return {
    firstName: firstNameOf(name),
    count: visited.length,
    pct: Math.round((visited.length / TOTAL_COUNTRIES) * 100),
    stamps: shown.map((r) => ({ flag: flagFor(r.country_code), name: r.country_name })),
    more: visited.length - shown.length,
    nextUp: countries.filter((r) => r.status === "want").slice(0, 3).map((r) => r.country_name),
  };
}

/** "Aastha has visited" / "I've visited" */
export function passportHeadline(p: Pick<Passport, "firstName">) {
  return p.firstName ? `${p.firstName} has visited` : "I've visited";
}
