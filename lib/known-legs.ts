/**
 * Journey times we've checked against a timetable or operator source, for legs where our distance formula is
 * clearly off (no Portuguese rail in the formula, Greek fast ferries far quicker than a generic ferry speed,
 * NZ's direct Rotorua–Wellington flight). Each entry replaces the estimated option of the same kind.
 * Times are typical door-to-door figures, rounded up a little; prices still come from the planner's estimate
 * formula (labelled as estimates on every page). Re-check the sources when timetables change.
 */
import type { LegKind } from "./transport";

export type KnownOption = {
  kind: Exclude<LegKind, "scenic">;
  emoji: string;
  title: string;
  durationMin: number;
  link: { label: string; url: string };
};

export type KnownLeg = {
  /** Our place names (destinations.ts), either direction. */
  between: [string, string];
  options: KnownOption[];
  /** Where the time comes from, and when we checked it. */
  sources: string[];
  checked: string;
};

const CP = { label: "CP timetable", url: "https://www.cp.pt/passageiros/en/train-times" };
const FERRIES = { label: "Ferry times", url: "https://www.ferryhopper.com/" };

export const KNOWN_LEGS: KnownLeg[] = [
  // ── Portugal (Alfa Pendular / Intercidades) ──
  {
    between: ["Lisbon", "Porto"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Alfa Pendular train", durationMin: 180, link: CP }],
    sources: ["https://www.seat61.com/trains-and-routes/lisbon-to-porto-by-train", "https://www.cp.pt/info/en/w/institucional/more-alfa-pendular-services"],
    checked: "2026-12-06", // about 2 h 50 – 3 h on the Alfa Pendular
  },
  {
    between: ["Lisbon", "Algarve"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Alfa Pendular train to Faro", durationMin: 185, link: CP }],
    sources: ["https://www.seat61.com/trains-and-routes/lisbon-to-faro-by-train.htm"],
    checked: "2026-12-06", // about 3 h; Intercidades about 3 h 30
  },
  {
    between: ["Porto", "Algarve"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Alfa Pendular train to Faro (direct, 2 a day)", durationMin: 355, link: CP }],
    sources: ["https://seat61.com/international-trains/other-cities/trains-from-Algarve.htm"],
    checked: "2026-12-06", // about 5 h 40 – 5 h 50
  },
  {
    between: ["Sintra", "Algarve"],
    options: [{ kind: "train", emoji: "🚆", title: "Train via Lisbon", durationMin: 250, link: CP }],
    sources: ["https://everyrail.com/trains/lisbon-to-sintra/", "https://www.seat61.com/trains-and-routes/lisbon-to-faro-by-train.htm"],
    checked: "2026-12-06", // Sintra–Lisbon about 40 min, then about 3 h to Faro, plus the change
  },
  {
    between: ["Sintra", "Porto"],
    options: [{ kind: "train", emoji: "🚆", title: "Train via Lisbon", durationMin: 245, link: CP }],
    sources: ["https://everyrail.com/trains/lisbon-to-sintra/", "https://www.seat61.com/trains-and-routes/lisbon-to-porto-by-train"],
    checked: "2026-12-06",
  },
  {
    between: ["Lisbon", "Sintra"],
    options: [{ kind: "train", emoji: "🚆", title: "Train from Rossio", durationMin: 40, link: CP }],
    sources: ["https://everyrail.com/trains/lisbon-to-sintra/"],
    checked: "2026-12-06",
  },
  // ── Greece (high-speed ferries from Piraeus and between the islands) ──
  {
    between: ["Athens", "Mykonos"],
    options: [{ kind: "ferry", emoji: "⛴️", title: "High-speed ferry from Piraeus", durationMin: 170, link: FERRIES }],
    sources: ["https://www.ferryhopper.com/en/ferry-routes/direct/piraeus-athens-to-mykonos"],
    checked: "2026-12-06", // about 2 h 20 – 2 h 55
  },
  {
    between: ["Athens", "Santorini"],
    options: [{ kind: "ferry", emoji: "⛴️", title: "High-speed ferry from Piraeus", durationMin: 315, link: FERRIES }],
    sources: ["https://www.ferryhopper.com/en/ferry-routes/direct/athens-piraeus-to-santorini", "https://greeka.com/cyclades/santorini/travel/athens-to-santorini"],
    checked: "2026-12-06", // about 4 h 30 – 6 h; conventional ferries 7 h or more
  },
  {
    between: ["Mykonos", "Santorini"],
    options: [{ kind: "ferry", emoji: "⛴️", title: "High-speed ferry", durationMin: 150, link: FERRIES }],
    sources: ["https://greeka.com/cyclades/santorini/ferries/"],
    checked: "2026-12-06", // about 2 – 2 h 30
  },
  {
    between: ["Santorini", "Crete"],
    options: [{ kind: "ferry", emoji: "⛴️", title: "High-speed ferry to Heraklion", durationMin: 135, link: FERRIES }],
    sources: ["https://greeka.com/crete/heraklion/ferries"],
    checked: "2026-12-06", // about 1 h 45 – 2 h on fast boats
  },
  // ── New Zealand ──
  {
    between: ["Rotorua", "Wellington"],
    options: [
      { kind: "flight", emoji: "✈️", title: "Direct flight (Air New Zealand)", durationMin: 75 + 150, link: { label: "Air New Zealand", url: "https://www.airnewzealand.co.nz/" } },
      { kind: "bus", emoji: "🚗", title: "Drive", durationMin: 365, link: { label: "Driving route", url: "https://www.tourism.net.nz/new-zealand/about-new-zealand/driving-routes/rotorua/rotorua-wellington" } },
    ],
    sources: ["https://www.flightsfrom.com/ROT-WLG", "https://www.tourism.net.nz/new-zealand/about-new-zealand/driving-routes/rotorua/rotorua-wellington"],
    checked: "2026-12-06", // flight about 1 h 15 (plus airport time); drive about 450 km, 6 h
  },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function knownLeg(from: string, to: string): KnownLeg | null {
  const a = norm(from);
  const b = norm(to);
  return KNOWN_LEGS.find((k) => { const [x, y] = k.between.map(norm); return (x === a && y === b) || (x === b && y === a); }) ?? null;
}
