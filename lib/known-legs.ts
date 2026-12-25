/**
 * Verified overrides: journey times (and, where a source gives them, prices) checked against an operator,
 * timetable or official source. When a leg is listed here, its options REPLACE every estimate for that leg
 * (distance formula and scenic-route share), in the itinerary pages, the city pages and the trip planner.
 *
 * Rules for adding a leg:
 *  - minutes, changes and prices come only from the sources listed, checked on the date given;
 *  - when a stop isn't a station (Amalfi Coast, Hakone, Mont-Saint-Michel, Provence, Milford Sound), the title
 *    names the station or port used and includes the last leg (ferry, bus, local train or drive);
 *  - `fromOnly` marks a "fastest service" time (shown as "from 3 h 23"); typical journeys take longer;
 *  - `price` is the source's own currency; it's converted to USD at the fixed fallback rates in lib/fx.ts.
 *    Without a sourced price the planner's estimate is used and labelled as an estimate.
 */
import type { LegKind } from "./transport";

/** `plus`: a part of the trip the price leaves out ("local train"), shown as "¥3,500 + local train". */
export type LocalPrice = { currency: string; min: number; max: number; plus?: string };

export type KnownOption = {
  kind: Exclude<LegKind, "scenic">;
  emoji: string;
  title: string;
  /** the title when travelling the other way (between[1] → between[0]), when the wording depends on direction */
  back?: string;
  /** Door to door, the figure used in every total. For a flight: time in the air + 150 min for airports. */
  durationMin: number;
  /** Direct flights only: scheduled time in the air (durationMin is this + 150), shown next to the door-to-door time. */
  airMin?: number;
  link: { label: string; url: string };
  changes?: number;
  fromOnly?: boolean;
  price?: LocalPrice;
};

export type KnownLeg = {
  /** Our place names (destinations.ts, or a base such as Te Anau), either direction. */
  between: [string, string];
  options: KnownOption[];
  /** Where the time (and price) comes from. */
  sources: string[];
  /** Date the sources were checked (YYYY-MM-DD). */
  checked: string;
};

const CP = { label: "CP timetable", url: "https://www.cp.pt/passageiros/en/train-times" };
const FERRIES = { label: "Ferry times", url: "https://www.ferryhopper.com/" };
const SBB = { label: "SBB timetable", url: "https://www.sbb.ch/en" };
const TRENITALIA = { label: "Trenitalia", url: "https://www.trenitalia.com/en.html" };
const SNCF = { label: "SNCF Connect", url: "https://www.sncf-connect.com/en-en/" };
const RENFE = { label: "Renfe", url: "https://www.renfe.com/es/en" };
const NZTA = { label: "Milford Road status (NZTA)", url: "https://www.nzta.govt.nz/projects/sh94-milford-road/sh94-milford-road-status/" };
const SBB_API = "https://transport.opendata.ch/ (official Swiss timetable, weekday morning departures, 13 Jan 2027)";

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
    options: [{ kind: "highspeed", emoji: "🚄", title: "Alfa Pendular train to Faro", back: "Alfa Pendular train from Faro", durationMin: 185, link: CP }],
    sources: ["https://www.seat61.com/trains-and-routes/lisbon-to-faro-by-train.htm"],
    checked: "2026-12-06", // about 3 h; Intercidades about 3 h 30
  },
  {
    between: ["Porto", "Algarve"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Alfa Pendular train to Faro (direct, 2 a day)", back: "Alfa Pendular train from Faro (direct, 2 a day)", durationMin: 355, link: CP }],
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
    options: [{ kind: "train", emoji: "🚆", title: "Train from Rossio", back: "Train to Rossio", durationMin: 40, link: CP }],
    sources: ["https://everyrail.com/trains/lisbon-to-sintra/"],
    checked: "2026-12-06",
  },
  // ── Greece (high-speed ferries from Piraeus and between the islands) ──
  {
    between: ["Athens", "Mykonos"],
    options: [{ kind: "ferry", emoji: "⛴️", title: "High-speed ferry from Piraeus", back: "High-speed ferry to Piraeus", durationMin: 170, link: FERRIES }],
    sources: ["https://www.ferryhopper.com/en/ferry-routes/direct/piraeus-athens-to-mykonos"],
    checked: "2026-12-06", // about 2 h 20 – 2 h 55
  },
  {
    between: ["Athens", "Santorini"],
    options: [{ kind: "ferry", emoji: "⛴️", title: "High-speed ferry from Piraeus", back: "High-speed ferry to Piraeus", durationMin: 315, link: FERRIES }],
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
    options: [{ kind: "ferry", emoji: "⛴️", title: "High-speed ferry to Heraklion", back: "High-speed ferry from Heraklion", durationMin: 135, link: FERRIES }],
    sources: ["https://greeka.com/crete/heraklion/ferries"],
    checked: "2026-12-06", // about 1 h 45 – 2 h on fast boats
  },
  // ── New Zealand ──
  {
    between: ["Rotorua", "Wellington"],
    options: [
      { kind: "flight", emoji: "✈️", title: "Direct flight (Air New Zealand)", airMin: 75, durationMin: 75 + 150, link: { label: "Air New Zealand", url: "https://www.airnewzealand.co.nz/" } },
      { kind: "bus", emoji: "🚗", title: "Drive", durationMin: 365, link: { label: "Driving route", url: "https://www.tourism.net.nz/new-zealand/about-new-zealand/driving-routes/rotorua/rotorua-wellington" } },
    ],
    sources: ["https://www.flightconnections.com/flights-from-rot-to-wlg", "https://www.tourism.net.nz/new-zealand/about-new-zealand/driving-routes/rotorua/rotorua-wellington"],
    checked: "2026-12-25", // flight: "fastest direct flight … 1 hour and 15 minutes", Air NZ only, non-stop (re-checked 25 Dec); drive checked 6 Dec, about 450 km, 6 h
  },
  {
    between: ["Queenstown", "Milford Sound"],
    options: [{ kind: "bus", emoji: "🚗", title: "Drive via Te Anau (about 290 km, no fuel or shops after Te Anau)", back: "Drive via Te Anau (about 290 km, no fuel or shops before Te Anau)", durationMin: 270, link: NZTA }],
    sources: ["https://www.doc.govt.nz/parks-and-recreation/places-to-go/fiordland/places/fiordland-national-park/places-to-go/milford-road-milford-sound-area/journey-tips-for-piopiotahi-milford-sound/"],
    checked: "2026-12-20", // DOC: "about 4.5 hours one way (without stops)"; return 600 km, 12–14 h
  },
  {
    between: ["Te Anau", "Milford Sound"],
    options: [{ kind: "bus", emoji: "🚗", title: "Drive the Milford Road (120 km)", durationMin: 150, link: NZTA }],
    sources: ["https://www.doc.govt.nz/parks-and-recreation/places-to-go/fiordland/places/fiordland-national-park/places-to-go/milford-road-milford-sound-area/journey-tips-for-piopiotahi-milford-sound/", "https://www.doc.govt.nz/milfordroad"],
    checked: "2026-12-20", // DOC journey tips: "about 2.5 hours one way (without stops)"
  },
  {
    between: ["Queenstown", "Te Anau"],
    options: [{ kind: "bus", emoji: "🚗", title: "Drive (170 km)", durationMin: 120, link: { label: "Getting to Fiordland", url: "https://www.fiordland.org.nz/plan/getting-to-fiordland/" } }],
    sources: ["https://www.fiordland.org.nz/plan/getting-to-fiordland/"],
    checked: "2026-12-20", // "Queenstown to Te Anau 170kms … Allow 2 hours driving"
  },
  // ── Japan ──
  {
    between: ["Kyoto", "Nara"],
    options: [
      { kind: "train", emoji: "🚆", title: "Kintetsu limited express to Kintetsu-Nara (by the park)", back: "Kintetsu limited express from Kintetsu-Nara to Kyoto", durationMin: 35, changes: 0, price: { currency: "JPY", min: 1280, max: 1280 }, link: { label: "Kintetsu", url: "https://www.kintetsu.co.jp/foreign/english/" } },
      { kind: "train", emoji: "🚆", title: "JR Miyakoji Rapid to JR Nara (Rail Pass valid)", back: "JR Miyakoji Rapid from JR Nara (Rail Pass valid)", durationMin: 45, changes: 0, price: { currency: "JPY", min: 720, max: 720 }, link: { label: "JR West", url: "https://www.westjr.co.jp/global/en/" } },
    ],
    sources: ["https://www.japan-guide.com/e/e4107.html"],
    checked: "2026-12-20",
  },
  {
    between: ["Tokyo", "Hakone"],
    options: [
      { kind: "train", emoji: "🚆", title: "Odakyu Romancecar, Shinjuku to Hakone-Yumoto (direct)", back: "Odakyu Romancecar, Hakone-Yumoto to Shinjuku (direct)", durationMin: 85, changes: 0, price: { currency: "JPY", min: 2470, max: 2470 }, link: { label: "Odakyu", url: "https://www.odakyu.jp/english/" } },
      { kind: "highspeed", emoji: "🚄", title: "Shinkansen to Odawara (Kodama or some Hikari), then 15 min local train to Hakone-Yumoto", back: "15 min local train from Hakone-Yumoto to Odawara, then Shinkansen (Kodama or some Hikari)", durationMin: 45, changes: 1, fromOnly: true, price: { currency: "JPY", min: 3500, max: 3500, plus: "local train" }, link: { label: "Japan rail", url: "https://www.jrpass.com/timetables" } },
    ],
    sources: ["https://www.japan-guide.com/e/e5206.html", "https://www.odakyu.jp/english/search/sightseeing/hakone"],
    checked: "2026-12-20", // Romancecar about 85 min, ¥2,470; Shinkansen Tokyo–Odawara about 30 min; Odawara–Hakone-Yumoto about 15 min
  },
  {
    between: ["Hakone", "Kyoto"],
    options: [
      { kind: "highspeed", emoji: "🚄", title: "Local train from Hakone-Yumoto to Odawara (15 min), then Hikari Shinkansen to Kyoto", back: "Hikari Shinkansen to Odawara, then local train to Hakone-Yumoto (15 min)", durationMin: 15 + 103, changes: 1, fromOnly: true, link: { label: "Japan rail", url: "https://www.jrpass.com/timetables" } },
    ],
    sources: ["https://www.odakyu.jp/english/search/sightseeing/hakone", "https://ekitan.com/en/article/odawara-to-kyoto-shinkansen"],
    checked: "2026-12-20", // fastest Hikari Odawara–Kyoto about 1 h 43; only some Hikari stop at Odawara (Kodama about 2 h 50+)
  },
  // ── Switzerland (official timetable) ──
  {
    between: ["Zurich", "Lucerne"],
    options: [{ kind: "train", emoji: "🚆", title: "InterRegio train (direct)", durationMin: 41, changes: 0, link: SBB }],
    sources: [SBB_API],
    checked: "2026-12-20", // 41 or 50 min, every 30 min
  },
  {
    between: ["Interlaken", "Lauterbrunnen"],
    options: [{ kind: "train", emoji: "🚆", title: "Regional train from Interlaken Ost (direct)", back: "Regional train to Interlaken Ost (direct)", durationMin: 22, changes: 0, link: SBB }],
    sources: [SBB_API],
    checked: "2026-12-20",
  },
  {
    between: ["Lauterbrunnen", "Zermatt"],
    options: [{ kind: "train", emoji: "🚆", title: "Train via Interlaken Ost, Spiez and Visp", back: "Train via Visp, Spiez and Interlaken Ost", durationMin: 163, changes: 3, fromOnly: true, link: SBB }],
    sources: [SBB_API, "https://www.thetrainline.com/en/train-times/lauterbrunnen-to-zermatt"],
    checked: "2026-12-20", // 2 h 43 – 2 h 46, 3 changes
  },
  {
    between: ["Zermatt", "Geneva"],
    options: [{ kind: "train", emoji: "🚆", title: "Train via Visp", durationMin: 232, changes: 1, fromOnly: true, link: SBB }],
    sources: [SBB_API, "https://www.thetrainline.com/en/train-times/geneva-to-zermatt"],
    checked: "2026-12-20", // 3 h 52 – 4 h 02, 1 change (Trainline: from about 3 h 30, Geneva → Zermatt)
  },
  // ── Italy ──
  {
    between: ["Rome", "Amalfi Coast"],
    options: [{ kind: "train", emoji: "🚆", title: "High-speed train to Salerno, then Travelmar ferry to Amalfi (35 min)", back: "Travelmar ferry from Amalfi to Salerno (35 min), then high-speed train", durationMin: 210, changes: 1, price: { currency: "EUR", min: 30 + 12, max: 70 + 12 }, link: TRENITALIA }],
    sources: ["https://www.roughguides.com/italy/getting-around/rome-to-amalfi-coast/", "https://www.florencetourism.org/?p=1387"],
    checked: "2026-12-20", // about 3 h 30 total; train €30–70 (Rough Guides), ferry Salerno–Amalfi €12 (Travelmar 2026 fare)
  },
  {
    between: ["Amalfi Coast", "Florence"],
    options: [{ kind: "train", emoji: "🚆", title: "Travelmar ferry to Salerno, then high-speed train to Florence", back: "High-speed train to Salerno, then Travelmar ferry to Amalfi", durationMin: 360, changes: 1, price: { currency: "EUR", min: 31 + 12, max: 77 + 12 }, link: TRENITALIA }],
    sources: ["https://www.florencetourism.org/?p=1387"],
    checked: "2026-12-20", // "about six hours door to door"; train €30.90–77, ferry €12 (source gives Florence → Amalfi)
  },
  {
    between: ["Rome", "Florence"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Direct high-speed train", durationMin: 83, changes: 0, fromOnly: true, link: TRENITALIA }],
    sources: ["https://www.thetrainline.com/train-times/rome-to-florence"],
    checked: "2026-12-20", // from 1 h 23; average about 1 h 39
  },
  {
    between: ["Florence", "Venice"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Direct high-speed train", durationMin: 121, changes: 0, fromOnly: true, link: TRENITALIA }],
    sources: ["https://www.thetrainline.com/train-times/florence-to-venice"],
    checked: "2026-12-20", // from 2 h 01; average about 2 h 15
  },
  {
    between: ["Cinque Terre", "Lake Como"],
    options: [{ kind: "train", emoji: "🚆", title: "Train from Monterosso to Varenna-Esino, 1 or more changes (usually in Milan)", back: "Train from Varenna-Esino to Monterosso, 1 or more changes (usually in Milan)", durationMin: 269, changes: 1, fromOnly: true, link: TRENITALIA }],
    sources: ["https://www.thetrainline.com/en/train-times/monterosso-to-varenna-esino", "https://www.raileurope.com/en-us/destinations/monterosso-varenna-esino-train"],
    checked: "2026-12-20", // from 4 h 29 (1 change), typically about 6 h 15
  },
  // ── France ──
  {
    between: ["Paris", "Mont-Saint-Michel"],
    options: [{ kind: "train", emoji: "🚆", title: "TGV from Montparnasse to Rennes, then bus to the Mont (1 h 15)", back: "Bus to Rennes (1 h 15), then TGV to Montparnasse", durationMin: 210, changes: 1, fromOnly: true, link: SNCF }],
    sources: ["https://www.seat61.com/places-of-interest/paris-to-mont-st-michel.htm"],
    checked: "2026-12-20", // via Rennes "as little as 3h30"; via Pontorson 4 h – 4 h 30
  },
  {
    between: ["Mont-Saint-Michel", "Lyon"],
    options: [{ kind: "train", emoji: "🚆", title: "Bus to Rennes (1 h 15), then direct TGV to Lyon (about 3 a day)", back: "Direct TGV to Rennes (about 3 a day), then bus to the Mont (1 h 15)", durationMin: 75 + 230, changes: 1, fromOnly: true, link: SNCF }],
    sources: ["https://www.seat61.com/places-of-interest/paris-to-mont-st-michel.htm", "https://www.thetrainline.com/train-times/rennes-to-lyon"],
    checked: "2026-12-20", // bus 1 h 15 + fastest direct Rennes–Lyon 3 h 50, not counting the wait in Rennes
  },
  {
    between: ["Paris", "Provence"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Direct TGV to Avignon", back: "Direct TGV from Avignon", durationMin: 158, changes: 0, fromOnly: true, link: SNCF }],
    sources: ["https://www.thetrainline.com/train-times/paris-to-avignon"],
    checked: "2026-12-20",
  },
  {
    between: ["Lyon", "Provence"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Direct train to Avignon", back: "Direct train from Avignon", durationMin: 62, changes: 0, fromOnly: true, link: SNCF }],
    sources: ["https://www.thetrainline.com/train-times/lyon-to-avignon"],
    checked: "2026-12-20", // from 1 h 02; average about 1 h 28
  },
  {
    between: ["Provence", "Nice"],
    options: [{ kind: "train", emoji: "🚆", title: "Train from Avignon to Nice (about 2 direct a day, others change)", back: "Train from Nice to Avignon (about 2 direct a day, others change)", durationMin: 206, fromOnly: true, link: SNCF }],
    sources: ["https://www.thetrainline.com/train-times/avignon-to-nice"],
    checked: "2026-12-20", // from 3 h 26; typically about 4 h 12
  },
  {
    between: ["Paris", "Lyon"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Direct TGV", durationMin: 113, changes: 0, fromOnly: true, link: SNCF }],
    sources: ["https://www.thetrainline.com/train-times/paris-to-lyon"],
    checked: "2026-12-20", // from 1 h 53; average about 1 h 57; about 29 a day
  },
  // ── Spain ──
  {
    between: ["Madrid", "Granada"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Direct high-speed train", durationMin: 203, changes: 0, fromOnly: true, link: RENFE }],
    sources: ["https://www.thetrainline.com/train-times/madrid-to-granada"],
    checked: "2026-12-20", // from 3 h 23; typically about 3 h 43
  },
  {
    between: ["Granada", "Seville"],
    options: [{ kind: "train", emoji: "🚆", title: "Direct train", durationMin: 160, changes: 0, link: RENFE }],
    sources: ["https://www.thetrainline.com/train-times/granada-to-seville"],
    checked: "2026-12-20", // fastest direct 2 h 40
  },
  // ── Follow-up to the 20 Dec report ──
  {
    between: ["Osaka", "Hiroshima"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Nozomi Shinkansen from Shin-Osaka (not covered by the JR Pass)", back: "Nozomi Shinkansen to Shin-Osaka (not covered by the JR Pass)", durationMin: 90, changes: 0, price: { currency: "JPY", min: 10000, max: 11000 }, link: { label: "Ekitan", url: "https://ekitan.com/en/article/osaka-to-hiroshima-shinkansen" } }],
    sources: ["https://ekitan.com/en/article/osaka-to-hiroshima-shinkansen"],
    checked: "2026-12-22", // "about 1 hour and 30 minutes", direct; about ¥10,000 unreserved, ¥11,000 reserved
  },
  {
    between: ["Lake Como", "Venice"],
    options: [{ kind: "train", emoji: "🚆", title: "Train from Varenna-Esino, 1 change (usually in Milan)", back: "Train to Varenna-Esino, 1 change (usually in Milan)", durationMin: 233, changes: 1, fromOnly: true, link: TRENITALIA }],
    sources: ["https://www.thetrainline.com/en/train-times/varenna-esino-to-venice"],
    checked: "2026-12-22", // from 3 h 53, usually about 5 h 13; no direct trains
  },
  {
    between: ["Auckland", "Rotorua"],
    options: [
      { kind: "bus", emoji: "🚗", title: "Drive (about 228 km)", durationMin: 163, link: { label: "GO Rentals route", url: "https://www.gorentals.co.nz/explore/trip-planner/auckland-to-rotorua-to-auckland-3-day-round-trip-itinerary/" } },
      { kind: "bus", emoji: "🚌", title: "InterCity bus (about 3 a day)", durationMin: 249, changes: 0, price: { currency: "NZD", min: 16, max: 80 }, link: { label: "InterCity", url: "https://www.intercity.co.nz/" } },
    ],
    sources: ["https://www.gorentals.co.nz/explore/trip-planner/auckland-to-rotorua-to-auckland-3-day-round-trip-itinerary/", "https://www.rome2rio.com/s/Auckland-Ferry-Terminal/Rotorua"],
    checked: "2026-12-22", // drive 228 km, 2 h 43 (GO Rentals); bus average 4 h 09, NZ$16–80 (Rome2rio)
  },
  // ── Remaining estimates, checked 22 Dec 2026 ──
  {
    between: ["Florence", "Cinque Terre"],
    options: [{ kind: "train", emoji: "🚆", title: "Train to La Spezia, then the Cinque Terre Express to the villages (no direct trains)", back: "Cinque Terre Express to La Spezia, then train to Florence (no direct trains)", durationMin: 164, changes: 1, fromOnly: true, link: TRENITALIA }],
    sources: ["https://www.thetrainline.com/via/europe/italy/how-to-get-to-cinque-terre-from-florence"],
    checked: "2026-12-22", // fastest 2 h 44; about three hours to Riomaggiore including changes
  },
  {
    between: ["Nara", "Osaka"],
    options: [
      { kind: "train", emoji: "🚆", title: "Kintetsu train to Osaka-Namba", back: "Kintetsu train from Osaka-Namba", durationMin: 40, changes: 0, link: { label: "Kintetsu", url: "https://www.kintetsu.co.jp/foreign/english/" } },
      { kind: "train", emoji: "🚆", title: "JR Yamatoji Rapid to Osaka Station", back: "JR Yamatoji Rapid from Osaka Station", durationMin: 50, changes: 0, link: { label: "JR West", url: "https://www.westjr.co.jp/global/en/" } },
    ],
    sources: ["http://narashikanko.or.jp/en/access/"],
    checked: "2026-12-22", // Kintetsu about 40 min direct from Osaka Namba; JR about 50 min direct from Osaka Station
  },
  {
    between: ["Auckland", "Bay of Islands"],
    options: [
      { kind: "bus", emoji: "🚗", title: "Drive to Paihia (about 226 km)", back: "Drive from Paihia (about 226 km)", durationMin: 168, link: { label: "Driving route", url: "https://www.rome2rio.com/s/Auckland/Paihia" } },
      { kind: "bus", emoji: "🚌", title: "InterCity bus to Paihia", back: "InterCity bus from Paihia", durationMin: 240, changes: 0, link: { label: "InterCity", url: "https://www.intercity.co.nz/north-island-buses/bus-auckland-to-paihia" } },
    ],
    sources: ["https://www.intercity.co.nz/north-island-buses/bus-auckland-to-paihia", "https://www.rome2rio.com/s/Auckland/Paihia"],
    checked: "2026-12-22", // bus about 4 h (InterCity); drive about 2 h 48, 225.8 km (Rome2rio)
  },
  {
    between: ["Coromandel", "Rotorua"],
    options: [{ kind: "bus", emoji: "🚗", title: "Drive from Hahei (about 206 km)", back: "Drive to Hahei (about 206 km)", durationMin: 154, link: { label: "Driving route", url: "https://www.rome2rio.com/s/Hahei/Rotorua" } }],
    sources: ["https://www.rome2rio.com/s/Hahei/Rotorua"],
    checked: "2026-12-22", // 2 h 34, 205.9 km (Whitianga: 2 h 45, 221.3 km)
  },
  {
    between: ["Bay of Islands", "Coromandel"],
    options: [
      { kind: "bus", emoji: "🚗", title: "Drive from Paihia to Hahei (about 400 km)", back: "Drive from Hahei to Paihia (about 400 km)", durationMin: 290, link: { label: "Driving route", url: "https://www.rome2rio.com/s/Paihia/Hahei" } },
      { kind: "bus", emoji: "🚌", title: "InterCity bus via Auckland to Thames, then taxi to Hahei", back: "Taxi from Hahei to Thames, then InterCity bus via Auckland", durationMin: 470, changes: 2, link: { label: "InterCity", url: "https://www.intercity.co.nz/" } },
    ],
    sources: ["https://www.rome2rio.com/s/Paihia/Hahei", "https://www.rome2rio.com/s/Paihia/Whitianga"],
    checked: "2026-12-24", // drive 4 h 50, 400.3 km; bus + taxi 7 h 50 (Whitianga: drive 5 h 1, 415.7 km)
  },
  {
    between: ["Wellington", "Queenstown"],
    options: [{ kind: "flight", emoji: "✈️", title: "Direct flight (Air New Zealand, Jetstar)", airMin: 85, durationMin: 85 + 150, link: { label: "Air New Zealand", url: "https://www.airnewzealand.com/en-nz/destination-queenstown" } }],
    sources: ["https://www.flightconnections.com/flights-from-wlg-to-zqn"],
    checked: "2026-12-25", // "fastest direct flight from Wellington to Queenstown takes 1 hour and 25 minutes" (NZ 605, JQ 279); Queenstown → Wellington is 1 h 20. Air NZ's own page gives no flight time.
  },
  {
    between: ["Auckland", "Queenstown"],
    options: [{ kind: "flight", emoji: "✈️", title: "Direct flight (Air New Zealand, Jetstar)", airMin: 115, durationMin: 115 + 150, link: { label: "Air New Zealand", url: "https://www.airnewzealand.com/en-nz/destination-queenstown" } }],
    sources: ["https://www.flightconnections.com/flights-from-akl-to-zqn"],
    checked: "2026-12-25", // "fastest direct flight from Auckland to Queenstown takes 1 hour and 55 minutes", Air NZ and Jetstar. Air NZ's own page gives no flight time.
  },
  {
    between: ["Chiang Mai", "Phuket"],
    options: [{ kind: "flight", emoji: "✈️", title: "Direct flight", airMin: 125, durationMin: 125 + 150, fromOnly: true, link: { label: "Flight times", url: "https://www.flightconnections.com/flights-from-cnx-to-hkt" } }],
    sources: ["https://www.flightconnections.com/flights-from-cnx-to-hkt"],
    checked: "2026-12-22", // fastest direct 2 h 05, plus 2 h 30 for airports
  },
  {
    between: ["Chiang Mai", "Krabi"],
    options: [{ kind: "flight", emoji: "✈️", title: "Direct flight", airMin: 120, durationMin: 120 + 150, fromOnly: true, link: { label: "Flight times", url: "https://www.flightconnections.com/flights-from-cnx-to-kbv" } }],
    sources: ["https://www.flightconnections.com/flights-from-cnx-to-kbv"],
    checked: "2026-12-22", // fastest direct 2 h, plus 2 h 30 for airports
  },
  {
    between: ["Bangkok", "Chiang Mai"],
    options: [{ kind: "flight", emoji: "✈️", title: "Direct flight (Don Mueang or Suvarnabhumi)", airMin: 75, durationMin: 75 + 150, fromOnly: true, link: { label: "Flight times", url: "https://www.flightconnections.com/flights-from-dmk-to-cnx" } }],
    sources: ["https://www.flightconnections.com/flights-from-dmk-to-cnx", "https://www.flightconnections.com/flights-from-bkk-to-cnx"],
    checked: "2026-12-22", // fastest direct 1 h 15 (Don Mueang), 1 h 20 (Suvarnabhumi), plus 2 h 30 for airports
  },
  {
    between: ["Hoi An", "Ho Chi Minh City"],
    options: [{ kind: "flight", emoji: "✈️", title: "Direct flight from Da Nang", back: "Direct flight to Da Nang", airMin: 95, durationMin: 95 + 150, fromOnly: true, link: { label: "Flight times", url: "https://www.flightconnections.com/flights-from-dad-to-sgn" } }],
    sources: ["https://www.flightconnections.com/flights-from-dad-to-sgn"],
    checked: "2026-12-22", // fastest direct 1 h 35, plus 2 h 30 for airports (not the drive to Da Nang)
  },
  {
    between: ["Hanoi", "Ha Long Bay"],
    options: [{ kind: "bus", emoji: "🚌", title: "Bus or limousine van on the expressway", durationMin: 150, fromOnly: true, link: { label: "Hanoi to Ha Long", url: "https://www.vietnamtourism.com/en/transport/hanoi-ha-long" } }],
    sources: ["https://www.vietnamtourism.com/en/transport/hanoi-ha-long"],
    checked: "2026-12-22", // 2 h 30 – 3 h 30 (fares in ₫ left out: no fixed VND rate in lib/fx.ts)
  },
  {
    // No direct flights from Van Don (VDO) to Da Nang: VDO's only non-stop route is seasonal to Ho Chi Minh City.
    between: ["Ha Long Bay", "Hoi An"],
    options: [
      { kind: "flight", emoji: "✈️", title: "Taxi to Hai Phong (Cat Bi) airport, direct flight to Da Nang, then 30 min by road to Hoi An", back: "30 min by road to Da Nang, direct flight to Hai Phong (Cat Bi), then taxi to Ha Long", durationMin: 44 + 80 + 150 + 28, changes: 2, fromOnly: true, link: { label: "Route options", url: "https://www.rome2rio.com/s/Ha-Long-Bay/Hoi-An" } },
      { kind: "flight", emoji: "✈️", title: "Bus to Hanoi, direct flight to Da Nang, then 30 min by road to Hoi An", back: "30 min by road to Da Nang, direct flight to Hanoi, then bus to Ha Long", durationMin: 150 + 85 + 150 + 28, changes: 2, fromOnly: true, link: { label: "Hanoi to Da Nang flights", url: "https://www.rome2rio.com/s/Hanoi/Da-Nang" } },
    ],
    sources: [
      "https://www.flightconnections.com/flights-from-van-don-vdo",
      "https://www.rome2rio.com/s/Ha-Long-Bay/Hoi-An",
      "https://www.rome2rio.com/s/Hanoi/Da-Nang",
      "https://www.rome2rio.com/s/Da-Nang-Airport-DAD/Hoi-An",
      "https://www.vietnamtourism.com/en/transport/hanoi-ha-long",
    ],
    // taxi Ha Long–Cat Bi 44 min, HPH–DAD 1 h 15–1 h 20; Hanoi bus from 2 h 30, HAN–DAD 1 h 20–1 h 25;
    // Da Nang airport–Hoi An 28 min by car; plus 2 h 30 for airports. Leaves out the cruise ferry back to shore.
    checked: "2026-12-24",
  },
  {
    between: ["Barcelona", "Madrid"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Direct high-speed train (AVE, Iryo or Ouigo)", durationMin: 150, changes: 0, fromOnly: true, link: RENFE }],
    sources: ["https://www.seat61.com/trains-and-routes/barcelona-to-madrid-by-train.htm", "https://www.thetrainline.com/en/train-times/barcelona-to-madrid"],
    checked: "2026-12-22", // as little as 2 h 30 (Seat 61); average about 3 h 15 (Trainline)
  },
  {
    between: ["Madrid", "Seville"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Direct high-speed train", durationMin: 150, changes: 0, fromOnly: true, price: { currency: "EUR", min: 28, max: 75 }, link: RENFE }],
    sources: ["https://seat61.com/Spain-trains.htm", "https://www.thetrainline.com/en/train-times/madrid-to-seville"],
    checked: "2026-12-22", // 2 h 30, from €28 in advance, €75 on the day (Seat 61); average 3 h 01 (Trainline)
  },
  {
    between: ["Paris", "Nice"],
    options: [{ kind: "flight", emoji: "✈️", title: "Direct flight (Orly or Charles de Gaulle)", airMin: 90, durationMin: 90 + 150, fromOnly: true, link: { label: "Flight times", url: "https://www.flightconnections.com/flights-from-ory-to-nce" } }],
    sources: ["https://www.flightconnections.com/flights-from-ory-to-nce", "https://www.flightconnections.com/flights-from-cdg-to-nce"],
    checked: "2026-12-22", // fastest direct 1 h 30 (Orly), 1 h 35 (CDG), plus 2 h 30 for airports
  },
  {
    between: ["Tokyo", "Kyoto"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Nozomi Shinkansen (Tokaido line)", durationMin: 135, changes: 0, price: { currency: "JPY", min: 13500, max: 14500 }, link: { label: "Ekitan", url: "https://ekitan.com/en/article/tokyo-to-kyoto-shinkansen" } }],
    sources: ["https://ekitan.com/en/article/tokyo-to-kyoto-shinkansen"],
    checked: "2026-12-22", // about 2 h 10 – 2 h 20 (timetable row 2 h 15); about ¥13,500 unreserved, ¥14,500 reserved
  },
  {
    between: ["Kyoto", "Osaka"],
    options: [{ kind: "highspeed", emoji: "🚄", title: "Shinkansen to Shin-Osaka", back: "Shinkansen from Shin-Osaka", durationMin: 15, changes: 0, price: { currency: "JPY", min: 1440, max: 2500 }, link: { label: "Ekitan", url: "https://ekitan.com/en/article/kyoto-to-osaka-shinkansen" } }],
    sources: ["https://ekitan.com/en/article/kyoto-to-osaka-shinkansen"],
    checked: "2026-12-22", // Nozomi about 15 min; about ¥1,440–1,500 unreserved, ¥2,500 reserved
  },
  {
    between: ["Krabi", "Phuket"],
    options: [
      { kind: "bus", emoji: "🚌", title: "Bus", durationMin: 141, changes: 0, link: { label: "Bus times", url: "https://www.rome2rio.com/s/Krabi/Phuket" } },
      { kind: "bus", emoji: "🚗", title: "Drive or taxi (about 162 km)", durationMin: 150, link: { label: "Driving route", url: "https://www.rome2rio.com/s/Krabi/Phuket" } },
    ],
    sources: ["https://www.rome2rio.com/s/Krabi/Phuket"],
    checked: "2026-12-22", // bus 2 h 21 – 2 h 23 (some about 3 h); drive 2 h 30, 162.2 km
  },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** The checked leg between two places, either way round; `reversed` when travelling between[1] → between[0]. */
export function knownLeg(from: string, to: string): (KnownLeg & { reversed: boolean }) | null {
  const a = norm(from);
  const b = norm(to);
  for (const k of KNOWN_LEGS) {
    const [x, y] = k.between.map(norm);
    if (x === a && y === b) return { ...k, reversed: false };
    if (x === b && y === a) return { ...k, reversed: true };
  }
  return null;
}
