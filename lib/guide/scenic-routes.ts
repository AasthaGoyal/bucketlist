/**
 * Famous scenic journeys. Durations are typical end-to-end times; prices are APPROXIMATE per-person ranges in USD
 * (standard class, incl. any compulsory seat reservation) and are labelled as estimates in the UI.
 * `stations` are in travel order; a route matches a leg when both ends of the leg are near two of its stations.
 */
/** A stop on the line. `aliases`: other names our places use for it ("Luzern", "Shin-Osaka"). */
export type Station = { name: string; lat: number; lng: number; aliases?: string[] };

export type ScenicRoute = {
  id: string;
  name: string;
  emoji: string;
  mode: "train" | "boat+train";
  countries: string[]; // iso2
  stations: Station[];
  durationMin: number; // whole route
  costUsd: [number, number];
  why: string;
  seat?: string;
  reservation: "required" | "recommended" | "none";
  season?: string;
  bookingUrl: string;
  /** Train category codes as they appear in the Swiss timetable (transport.opendata.ch). */
  sbbCategories?: string[];
  /** Set when the whole route's durationMin was checked against a timetable. */
  checked?: { source: string; date: string };
};

const s = (name: string, lat: number, lng: number, aliases?: string[]): Station => ({ name, lat, lng, ...(aliases ? { aliases } : {}) });

export const SCENIC_ROUTES: ScenicRoute[] = [
  {
    id: "glacier-express", name: "Glacier Express", emoji: "🚂", mode: "train", countries: ["CH"],
    stations: [s("Zermatt", 46.0244, 7.7484), s("Brig", 46.3196, 7.988), s("Andermatt", 46.6357, 8.5939), s("Chur", 46.853, 9.529), s("Davos", 46.8027, 9.836), s("St. Moritz", 46.498, 9.838)],
    durationMin: 480, costUsd: [170, 320],
    why: "The 'slowest express in the world': 291 bridges, 91 tunnels and the 2,033 m Oberalp Pass in panoramic carriages.",
    seat: "Either side; book a window seat in the panorama car.",
    reservation: "required", season: "Year-round (fewer trains mid-Oct to mid-Dec)",
    bookingUrl: "https://www.glacierexpress.ch/en/", sbbCategories: ["GEX"],
  },
  {
    id: "bernina-express", name: "Bernina Express", emoji: "🚂", mode: "train", countries: ["CH", "IT"],
    stations: [s("Chur", 46.853, 9.529), s("St. Moritz", 46.498, 9.838), s("Pontresina", 46.4906, 9.9017), s("Poschiavo", 46.3245, 10.0582), s("Tirano", 46.2157, 10.1661)],
    durationMin: 240, costUsd: [70, 140],
    why: "UNESCO-listed line over the Bernina Pass past glaciers, then down to palm trees in Italy via the Brusio spiral viaduct.",
    seat: "Right side heading south (to Tirano) for Lago Bianco and the Morteratsch glacier.",
    reservation: "required", bookingUrl: "https://www.rhb.ch/en/panoramic-trains/bernina-express", sbbCategories: ["BEX"],
  },
  {
    id: "goldenpass-express", name: "GoldenPass Express", emoji: "🚆", mode: "train", countries: ["CH"],
    stations: [s("Montreux", 46.4312, 6.9107), s("Gstaad", 46.475, 7.2861), s("Zweisimmen", 46.5554, 7.3735), s("Spiez", 46.6866, 7.6801), s("Interlaken", 46.6863, 7.8632)],
    durationMin: 195, costUsd: [60, 130],
    why: "From Lake Geneva's vineyards through the Gstaad chalets to the Bernese Oberland lakes, without changing trains.",
    seat: "Right side heading to Interlaken for Lake Thun; left side for the Lake Geneva views near Montreux.",
    reservation: "recommended", bookingUrl: "https://www.goldenpass.ch/en/", sbbCategories: ["GPX"],
  },
  {
    id: "luzern-interlaken", name: "Luzern–Interlaken Express", emoji: "🚆", mode: "train", countries: ["CH"],
    stations: [s("Lucerne", 47.0502, 8.3093, ["Luzern"]), s("Lungern", 46.7858, 8.1597), s("Brünig", 46.757, 8.138), s("Brienz", 46.7542, 8.0368), s("Interlaken", 46.6863, 7.8632, ["Interlaken Ost"])],
    durationMin: 108, checked: { source: "https://transport.opendata.ch/ (official Swiss timetable: Luzern 09:06 → Interlaken Ost 10:54, hourly, direct)", date: "2026-12-20" }, costUsd: [35, 50],
    why: "Seven lakes, the Brünig Pass and the turquoise Lake Brienz in under two hours.",
    seat: "Window seat; the lakes appear on both sides.",
    reservation: "none", bookingUrl: "https://www.sbb.ch/en", sbbCategories: ["LIX", "PE"],
  },
  {
    id: "gotthard-panorama", name: "Gotthard Panorama Express", emoji: "⛴️", mode: "boat+train", countries: ["CH"],
    stations: [s("Lucerne", 47.0502, 8.3093, ["Luzern"]), s("Flüelen", 46.9046, 8.6236), s("Göschenen", 46.6672, 8.5878), s("Bellinzona", 46.1955, 9.0294), s("Lugano", 46.0037, 8.9511)],
    durationMin: 330, costUsd: [130, 220],
    why: "A paddle-steamer across Lake Lucerne, then the historic Gotthard line's spiral tunnels down to Italian-speaking Ticino.",
    seat: "Left side on the train heading south for the Wassen church views.",
    reservation: "required", season: "Spring to autumn (about Apr–Oct)", bookingUrl: "https://www.gotthard-panorama-express.ch/en/", sbbCategories: ["PE"],
  },
  {
    id: "centovalli", name: "Centovalli Railway", emoji: "🚆", mode: "train", countries: ["CH", "IT"],
    stations: [s("Locarno", 46.1724, 8.8016), s("Intragna", 46.1765, 8.7015), s("Santa Maria Maggiore", 46.1335, 8.4608), s("Domodossola", 46.1145, 8.2914)],
    durationMin: 110, costUsd: [30, 55],
    why: "'Hundred valleys': 83 bridges over chestnut-forested gorges between Ticino and Piedmont.",
    reservation: "recommended", bookingUrl: "https://www.centovalli.ch/en/",
  },
  {
    id: "bergen-railway", name: "Bergen Railway", emoji: "🚆", mode: "train", countries: ["NO"],
    stations: [s("Oslo", 59.911, 10.753), s("Geilo", 60.5341, 8.2066), s("Finse", 60.6015, 7.5045), s("Myrdal", 60.7354, 7.1207), s("Voss", 60.6287, 6.4142), s("Bergen", 60.3913, 5.3221)],
    durationMin: 420, costUsd: [40, 160],
    why: "Northern Europe's highest railway, across the Hardangervidda plateau and its glaciers.",
    seat: "Left side heading to Bergen for the best plateau views.",
    reservation: "recommended", bookingUrl: "https://www.vy.no/en",
  },
  {
    id: "flam-railway", name: "Flåm Railway", emoji: "🚂", mode: "train", countries: ["NO"],
    stations: [s("Myrdal", 60.7354, 7.1207), s("Flåm", 60.8627, 7.1136)],
    durationMin: 60, costUsd: [50, 75],
    why: "One of the steepest standard-gauge railways: waterfalls and a fjord at the bottom.",
    seat: "Either side; it stops at Kjosfossen waterfall.",
    reservation: "recommended", bookingUrl: "https://www.norwaysbest.com/flamsbana",
  },
  {
    id: "west-highland", name: "West Highland Line", emoji: "🚂", mode: "train", countries: ["GB"],
    stations: [s("Glasgow", 55.8642, -4.2518), s("Crianlarich", 56.3906, -4.6182), s("Rannoch", 56.686, -4.5768), s("Fort William", 56.8198, -5.1052), s("Glenfinnan", 56.8717, -5.4339), s("Mallaig", 57.0045, -5.8301)],
    durationMin: 320, costUsd: [40, 90],
    why: "Lochs, Rannoch Moor and the Glenfinnan Viaduct (the 'Harry Potter bridge'); the Jacobite steam train runs Fort William–Mallaig in summer.",
    seat: "Left side to Mallaig for the viaduct.",
    reservation: "recommended", season: "Jacobite steam: about Apr–Oct", bookingUrl: "https://www.scotrail.co.uk/",
  },
  {
    id: "semmering", name: "Semmering Railway", emoji: "🚆", mode: "train", countries: ["AT"],
    stations: [s("Vienna", 48.2082, 16.3738), s("Gloggnitz", 47.6758, 15.9382), s("Semmering", 47.6339, 15.8296), s("Mürzzuschlag", 47.6052, 15.6741), s("Graz", 47.0707, 15.4395)],
    durationMin: 160, costUsd: [30, 65],
    why: "The world's first mountain railway (UNESCO): stone viaducts and tunnels through the Alps' eastern edge.",
    seat: "Right side heading to Graz.",
    reservation: "none", bookingUrl: "https://www.oebb.at/en/",
  },
  {
    id: "brenner", name: "Brenner Railway", emoji: "🚆", mode: "train", countries: ["AT", "IT"],
    stations: [s("Innsbruck", 47.2692, 11.4041), s("Brenner", 47.0024, 11.5056), s("Bolzano", 46.4983, 11.3548), s("Trento", 46.0748, 11.1217), s("Verona", 45.4384, 10.9916)],
    durationMin: 210, costUsd: [35, 80],
    why: "Over the Brenner Pass into the Dolomites' valleys and the South Tyrol vineyards.",
    reservation: "recommended", bookingUrl: "https://www.oebb.at/en/",
  },
  {
    id: "cinque-terre", name: "Cinque Terre line", emoji: "🚆", mode: "train", countries: ["IT"],
    stations: [s("La Spezia", 44.1025, 9.8241), s("Riomaggiore", 44.0991, 9.7376), s("Vernazza", 44.1349, 9.6838), s("Monterosso", 44.1461, 9.6547), s("Levanto", 44.1693, 9.6118)],
    durationMin: 30, costUsd: [5, 20],
    why: "Hops between the five cliff villages with sea glimpses between tunnels; the Cinque Terre Card covers unlimited rides.",
    reservation: "none", bookingUrl: "https://www.cinqueterre.eu.com/en/cinque-terre-card",
  },
  {
    id: "tokaido-shinkansen", name: "Tokaido Shinkansen", emoji: "🚄", mode: "train", countries: ["JP"],
    stations: [s("Tokyo", 35.6812, 139.7671), s("Odawara", 35.2564, 139.1553), s("Shin-Fuji", 35.1427, 138.6633), s("Nagoya", 35.1709, 136.8815), s("Kyoto", 34.9858, 135.7588), s("Osaka", 34.7335, 135.5003, ["Shin-Osaka"])],
    durationMin: 135, costUsd: [90, 140],
    why: "The bullet train at 285 km/h, with a clear-day view of Mt Fuji about 40 minutes out of Tokyo.",
    seat: "Seat E (right side heading west to Kyoto) for Mt Fuji.",
    reservation: "recommended", bookingUrl: "https://smart-ex.jp/en/",
  },
  {
    id: "perurail-vistadome", name: "PeruRail Vistadome", emoji: "🚆", mode: "train", countries: ["PE"],
    stations: [s("Cusco", -13.532, -71.967), s("Ollantaytambo", -13.2583, -72.2643), s("Machu Picchu", -13.1547, -72.5254)],
    durationMin: 210, costUsd: [70, 160],
    why: "Glass-roof carriages down the Sacred Valley beside the Urubamba river to Aguas Calientes.",
    seat: "Left side heading to Machu Picchu for the river.",
    reservation: "required", bookingUrl: "https://www.perurail.com/",
  },
  {
    id: "tranzalpine", name: "TranzAlpine", emoji: "🚆", mode: "train", countries: ["NZ"],
    stations: [s("Christchurch", -43.5321, 172.6362), s("Arthur's Pass", -42.94, 171.56), s("Greymouth", -42.4504, 171.2108)],
    durationMin: 300, costUsd: [100, 190],
    why: "Coast to coast across the Southern Alps, with an open-air viewing carriage.",
    reservation: "required", bookingUrl: "https://www.greatjourneysnz.com/tranzalpine/",
  },
  {
    id: "rocky-mountaineer", name: "Rocky Mountaineer", emoji: "🚂", mode: "train", countries: ["CA"],
    stations: [s("Vancouver", 49.2827, -123.1207), s("Kamloops", 50.6745, -120.3273), s("Banff", 51.1784, -115.5708)],
    durationMin: 1920, costUsd: [1500, 3000],
    why: "A two-day luxury daylight journey through the Rockies (overnight in Kamloops); a trip in itself.",
    reservation: "required", season: "Apr–Oct", bookingUrl: "https://www.rockymountaineer.com/",
  },
  {
    id: "hai-van", name: "Reunification Express over the Hải Vân Pass", emoji: "🚆", mode: "train", countries: ["VN"],
    stations: [s("Huế", 16.4637, 107.5909), s("Lăng Cô", 16.2484, 108.0723), s("Đà Nẵng", 16.0544, 108.2022), s("Hoi An", 15.88, 108.335)],
    durationMin: 165, costUsd: [5, 20],
    why: "Hugs the coast around the Hải Vân Pass, one of Vietnam's prettiest rail stretches.",
    seat: "Left side heading south (Huế → Đà Nẵng) for the sea.",
    reservation: "recommended", bookingUrl: "https://dsvn.vn/",
  },
];

/** National rail passes worth mentioning when a trip has several train legs in that country. */
export const RAIL_PASSES: { iso2: string; minLegs: number; text: string; url: string }[] = [
  { iso2: "CH", minLegs: 3, text: "A Swiss Travel Pass usually covers these trains, lake boats, city transport & 500+ museums (approx. from CHF 244 for 3 days; panoramic-train seat reservations extra).", url: "https://www.travelswitzerland.com/" },
  { iso2: "JP", minLegs: 3, text: "A JR Pass or regional pass can be cheaper than single Shinkansen tickets for this route; compare before you buy.", url: "https://japanrailpass.net/en/" },
  { iso2: "AT", minLegs: 3, text: "The Austrian Klimaticket or an Interrail One Country Pass can beat single tickets for this many train trips.", url: "https://www.interrail.eu/" },
  { iso2: "IT", minLegs: 4, text: "Book Italian high-speed trains (Frecciarossa / Italo) early; prices rise close to departure. Regional trains are fixed-price.", url: "https://www.trenitalia.com/en.html" },
];
