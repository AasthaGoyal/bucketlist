/**
 * "Dream" content for Home & Landing: a hero spot + photo per guide country, typical best months,
 * which traveller types it suits, travel quotes, and the pickers for "Perfect next month" and "Surprise me".
 * Everything here is static & pure (no network), so it's instant and testable.
 * Best months are general climate guidance (0 = Jan); Explore shows the live, place-specific weather.
 */
import { COUNTRIES, type Country } from "./guide/destinations";
import { PROFILE_TO_TIER, flag, tierIndex } from "./guide/search";
import { MONTHS, bestLabel } from "./climate";
import { commonsPhoto, type CommonsPhoto } from "./commons";
import { unsplashCredit, unsplashUrl, type UnsplashPick } from "./unsplash";
import UNSPLASH from "./guide/unsplash-picks.json";

export type Vibe = "relax" | "adventure" | "culture" | "foodie" | "nightlife" | "nature";

export type Inspo = {
  /** The spot shown on the photo (e.g. "Lauterbrunnen"). */
  spot: string;
  /** English Wikipedia page whose lead image is the photo. */
  photo: string;
  /** One short line that makes you want to go. */
  hook: string;
  /** Wikimedia Commons file path of the photo (resolved once from `photo`; see lib/commons.ts). */
  img?: string;
  /** Largest thumbnail width the original supports (default 1920). */
  imgMax?: 500 | 960 | 1280;
  best: number[];
  vibes: Vibe[];
};

export const INSPO: Record<string, Inspo> = {
  switzerland: { spot: "Lauterbrunnen", photo: "Lauterbrunnen", img: "2/29/1_lauterbrunnen_valley_wengen_2022.jpg", hook: "A valley of 72 waterfalls under snowy peaks", best: [5, 6, 7, 8], vibes: ["nature", "adventure", "relax"] },
  france: { spot: "Paris", photo: "Paris", img: "4/4b/La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg", hook: "Croissants, galleries and golden evenings by the Seine", best: [4, 5, 8], vibes: ["culture", "foodie"] },
  italy: { spot: "Amalfi Coast", photo: "Positano", img: "9/9b/Positano_Sunset.JPG", hook: "Pastel villages tumbling into a turquoise sea", best: [4, 5, 8, 9], vibes: ["foodie", "culture", "relax"] },
  spain: { spot: "Seville", photo: "Plaza de España (Seville)", img: "b/b6/Plaza_de_Espa%C3%B1a_%28Sevilla%29_-_01.jpg", hook: "Flamenco nights, tapas and Moorish palaces", best: [3, 4, 9, 10], vibes: ["foodie", "nightlife", "culture"] },
  portugal: { spot: "Lisbon", photo: "Belém Tower", img: "6/65/Torre_Bel%C3%A9m_April_2009-4a.jpg", hook: "Trams, tiles, pastéis de nata and Atlantic light", best: [4, 5, 8, 9], vibes: ["foodie", "culture", "relax"] },
  germany: { spot: "Neuschwanstein", photo: "Neuschwanstein Castle", img: "e/ef/Schloss_Neuschwanstein_%2845_mm%29.jpg", hook: "Fairytale castles, forests and beer gardens", best: [4, 5, 6, 8], vibes: ["culture", "nature", "nightlife"] },
  austria: { spot: "Hallstatt", photo: "Hallstatt", img: "b/b0/Hallstatt_-_Zentrum_.JPG", hook: "A lakeside village straight out of a storybook", best: [5, 6, 7, 8, 11], vibes: ["nature", "culture", "relax"] },
  netherlands: { spot: "Keukenhof", photo: "Keukenhof", img: "d/de/26Y_1599_2.jpg", hook: "Canals, bikes and fields of tulips", best: [3, 4, 5, 8], vibes: ["culture", "nightlife"] },
  belgium: { spot: "Bruges", photo: "Bruges", img: "9/9a/Br%C3%BCgge_Blick_vom_Belfried_4.jpg", hook: "Medieval canals, waffles and world-class chocolate", best: [4, 5, 6, 8], vibes: ["foodie", "culture"] },
  uk: { spot: "Isle of Skye", photo: "Old Man of Storr", img: "b/b4/The_Storr_by_Grinner.jpg", hook: "Wild highlands, castles and cosy pubs", best: [4, 5, 6, 7, 8], vibes: ["nature", "culture", "nightlife"] },
  ireland: { spot: "Cliffs of Moher", photo: "Cliffs of Moher", img: "d/d1/Cliffs-Of-Moher-OBriens-From-South.JPG", hook: "Emerald cliffs, live music and the warmest welcome", best: [4, 5, 6, 7, 8], vibes: ["nature", "nightlife"] },
  greece: { spot: "Santorini", photo: "Oia, Greece", img: "3/37/Oia_sunset_-_panoramio_%282%29.jpg", hook: "White villages, blue domes and the world's best sunsets", best: [4, 5, 8, 9], vibes: ["relax", "culture", "foodie"] },
  croatia: { spot: "Plitvice Lakes", photo: "Plitvice Lakes National Park", img: "3/39/View_in_Plitvice_Lakes_National_Park.jpg", hook: "Turquoise lakes, waterfalls and island hopping", best: [4, 5, 8, 9], vibes: ["nature", "relax", "adventure"] },
  czechia: { spot: "Prague", photo: "Charles Bridge", img: "2/22/Prague_07-2016_view_from_Lesser_Town_Tower_of_Charles_Bridge_img3.jpg", hook: "A city of a hundred spires and candlelit cellars", best: [4, 5, 8, 9, 11], vibes: ["culture", "nightlife"] },
  hungary: { spot: "Budapest", photo: "Hungarian Parliament Building", img: "9/99/Hungarian_Parliament_Building_from_across_the_Danube%2C_2025-01-11.jpg", hook: "Thermal baths, ruin bars and Danube views", best: [3, 4, 8, 9], vibes: ["relax", "nightlife", "culture"] },
  poland: { spot: "Kraków", photo: "Main Square, Kraków", img: "1/18/Sukiennice_and_Main_Market_Square_Krakow_Poland.JPG", hook: "Old-world squares, pierogi and mountain air", best: [4, 5, 6, 8], vibes: ["culture", "foodie"] },
  norway: { spot: "Lofoten", photo: "Lofoten", img: "5/59/Moskenes_Reinebringen_lub_2025-07-21_img09_Aussicht.jpg", hook: "Fjords, red cabins and the midnight sun", best: [5, 6, 7], vibes: ["nature", "adventure"] },
  sweden: { spot: "Stockholm", photo: "Gamla stan", img: "8/8a/Gamla_stan_September_2014_01.jpg", hook: "Island city, fika breaks and northern lights up north", best: [5, 6, 7], vibes: ["culture", "nature"] },
  denmark: { spot: "Copenhagen", photo: "Nyhavn", img: "a/ad/The_Nyhavn_Canal_3.jpg", hook: "Colourful harbours, hygge and New Nordic food", best: [5, 6, 7], vibes: ["foodie", "culture"] },
  iceland: { spot: "Iceland", photo: "Skógafoss", img: "8/8c/2008-05-24_35_Sk%C3%B3gafoss.jpg", hook: "Waterfalls, glaciers and dancing auroras", best: [5, 6, 7, 1, 2], vibes: ["nature", "adventure"] },
  finland: { spot: "Saariselkä, Lapland", photo: "Saariselkä", img: "5/5b/Kaunisp%C3%A4%C3%A4.jpg", imgMax: 960, hook: "Saunas, snow forests and the northern lights", best: [1, 2, 6, 7], vibes: ["nature", "relax", "adventure"] },
  turkey: { spot: "Cappadocia", photo: "Cappadocia", img: "5/59/Cappadocia_balloon_trip%2C_Ortahisar_Castle_%2811893715185%29.jpg", hook: "Hot-air balloons over fairy chimneys at sunrise", best: [3, 4, 8, 9], vibes: ["adventure", "culture", "foodie"] },
  morocco: { spot: "Chefchaouen", photo: "Chefchaouen", img: "7/7c/Chefchaouen-the-blue-city-of-morocco-with-palm-trees-and-the-mountain-view-in-the-backrgound.jpg", hook: "Blue-washed towns, spice souks and Sahara stars", best: [2, 3, 4, 9, 10], vibes: ["culture", "adventure", "foodie"] },
  egypt: { spot: "Giza", photo: "Giza pyramid complex", img: "9/96/Pyramids_of_the_Giza_Necropolis.jpg", hook: "Pyramids, temples and a cruise down the Nile", best: [10, 11, 0, 1, 2], vibes: ["culture", "adventure"] },
  uae: { spot: "Dubai", photo: "Burj Khalifa", img: "9/90/Burj_Khalifa_%28worlds_tallest_building%29_and_the_Dubai_skyline_%2825781049892%29.jpg", hook: "Desert dunes by day, skyline lights by night", best: [10, 11, 0, 1, 2], vibes: ["relax", "nightlife"] },
  "south-africa": { spot: "Cape Town", photo: "Table Mountain", img: "d/dc/Table_Mountain_DanieVDM.jpg", hook: "Table Mountain, penguins and winelands", best: [0, 1, 2, 3, 10, 11], vibes: ["nature", "adventure", "foodie"] },
  kenya: { spot: "Maasai Mara", photo: "Maasai Mara", img: "1/17/Masai_Mara_at_Sunset.jpg", hook: "The great migration and lions at golden hour", best: [6, 7, 8, 9, 0, 1], vibes: ["nature", "adventure"] },
  india: { spot: "Agra", photo: "Taj Mahal", img: "1/1d/Taj_Mahal_%28Edited%29.jpeg", hook: "Palaces, spice and colour in every direction", best: [10, 11, 0, 1, 2], vibes: ["culture", "foodie", "adventure"] },
  thailand: { spot: "Phi Phi Islands", photo: "Phi Phi Islands", img: "e/e7/KohPhiPhi.JPG", hook: "Limestone islands, night markets and temples", best: [10, 11, 0, 1, 2], vibes: ["relax", "foodie", "nightlife"] },
  vietnam: { spot: "Ha Long Bay", photo: "Ha Long Bay", img: "7/79/Ha_Long_Bay_in_2019.jpg", hook: "Emerald bays, lantern towns and the best noodles", best: [1, 2, 3, 9, 10], vibes: ["foodie", "nature", "adventure"] },
  indonesia: { spot: "Bali", photo: "Pura Ulun Danu Bratan", img: "7/77/Pura_Ulun_Danu_Bratan%2C_2022.jpg", hook: "Rice terraces, temples and surf at sunset", best: [4, 5, 6, 7, 8], vibes: ["relax", "nature", "adventure"] },
  japan: { spot: "Kyoto", photo: "Kyoto", img: "a/ae/Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg", hook: "Temples, cherry blossoms and incredible food", best: [2, 3, 9, 10], vibes: ["culture", "foodie", "nature"] },
  "south-korea": { spot: "Seoul", photo: "Gyeongbokgung", img: "6/63/%EA%B4%91%ED%99%94%EB%AC%B8_%EC%9B%94%EB%8C%80.jpg", hook: "Palaces, K-food and neon nights", best: [3, 4, 8, 9], vibes: ["foodie", "nightlife", "culture"] },
  singapore: { spot: "Singapore", photo: "Gardens by the Bay", img: "5/5d/Supertree_Grove%2C_Gardens_by_the_Bay%2C_Singapore_-_20120712-02.jpg", hook: "Supertrees, hawker feasts and rooftop bars", best: [1, 2, 3, 6, 7], vibes: ["foodie", "nightlife"] },
  "sri-lanka": { spot: "Sigiriya", photo: "Sigiriya", img: "e/e6/Sigiriya_%28141688197%29.jpeg", hook: "Tea hills, leopards and a rock fortress", best: [0, 1, 2, 3], vibes: ["nature", "culture", "adventure"] },
  maldives: { spot: "Maldives", photo: "Malé", img: "8/83/Mal%C3%A9.jpg", hook: "Coral islands, overwater villas and the clearest water on earth", best: [0, 1, 2, 3, 11], vibes: ["relax"] },
  nepal: { spot: "Himalaya", photo: "Annapurna Massif", img: "b/b2/Annapurna_Massif_Aerial_View.jpg", hook: "Himalayan trails and prayer flags in the wind", best: [9, 10, 2, 3], vibes: ["adventure", "nature", "culture"] },
  usa: { spot: "Grand Canyon", photo: "Grand Canyon", img: "3/31/Canyon_River_Tree_%28165872763%29.jpeg", hook: "Canyons, road trips and big-city energy", best: [3, 4, 8, 9], vibes: ["adventure", "nature", "nightlife"] },
  canada: { spot: "Banff", photo: "Moraine Lake", img: "c/c5/Moraine_Lake_17092005.jpg", hook: "Glacier-blue lakes and Rocky Mountain trails", best: [5, 6, 7, 8], vibes: ["nature", "adventure"] },
  mexico: { spot: "Chichén Itzá", photo: "Chichen Itza", img: "5/51/Chichen_Itza_3.jpg", hook: "Mayan ruins, cenotes and the best tacos", best: [10, 11, 0, 1, 2, 3], vibes: ["foodie", "culture", "relax"] },
  peru: { spot: "Machu Picchu", photo: "Machu Picchu", img: "b/bb/Machu_Picchu%2C_2023_%28012%29.jpg", hook: "The lost Inca city above the clouds", best: [4, 5, 6, 7, 8], vibes: ["adventure", "culture", "nature"] },
  brazil: { spot: "Rio de Janeiro", photo: "Christ the Redeemer (statue)", img: "4/4f/Christ_the_Redeemer_-_Cristo_Redentor.jpg", hook: "Beaches, samba and rainforest peaks", best: [8, 9, 10, 2, 3], vibes: ["nightlife", "relax", "nature"] },
  argentina: { spot: "Patagonia", photo: "Perito Moreno Glacier", img: "c/c8/Perito_Moreno_Glacier_2023.jpg", hook: "Glaciers, tango and a perfect steak", best: [10, 11, 0, 1, 2], vibes: ["adventure", "nature", "foodie"] },
  australia: { spot: "Sydney", photo: "Sydney Opera House", img: "e/e1/Sydney_Opera_House_2026.jpg", hook: "Harbour sunsets, reefs and the outback", best: [8, 9, 10, 2, 3], vibes: ["nature", "relax", "adventure"] },
  "new-zealand": { spot: "Milford Sound", photo: "Milford Sound", img: "b/b6/Milford_Sound_%28New_Zealand%29.JPG", hook: "Fjords, glaciers and adventure capital thrills", best: [11, 0, 1, 2], vibes: ["adventure", "nature"] },
};

/** Short travel quotes (public-domain authors) + a few of our own. */
export const QUOTES: { text: string; by: string }[] = [
  { text: "The world is a book, and those who do not travel read only one page.", by: "Attributed to St Augustine" },
  { text: "Travel is fatal to prejudice, bigotry and narrow-mindedness.", by: "Mark Twain" },
  { text: "Traveling, it leaves you speechless, then turns you into a storyteller.", by: "Ibn Battuta" },
  { text: "Not all those who wander are lost.", by: "J. R. R. Tolkien" },
  { text: "To travel is to live.", by: "Hans Christian Andersen" },
  { text: "A journey of a thousand miles begins with a single step.", by: "Lao Tzu" },
  { text: "Twenty years from now you will be more disappointed by the things you didn't do.", by: "Attributed to Mark Twain" },
  { text: "Live your life by a compass, not a clock.", by: "Attributed to Stephen Covey" },
  { text: "The best time to go is closer than you think.", by: "Bucketlist" },
  { text: "Collect moments, not things.", by: "Bucketlist" },
  { text: "Your bucket list called. It misses you.", by: "Bucketlist" },
  { text: "Somewhere on this list is your next favourite place.", by: "Bucketlist" },
];

export function quoteFor(i: number) {
  return QUOTES[((i % QUOTES.length) + QUOTES.length) % QUOTES.length];
}

/** Months right before/after a best run that aren't best themselves: nice weather, fewer crowds. */
export function shoulderOf(best: number[]) {
  const set = new Set(best);
  const out = new Set<number>();
  for (const m of best) {
    for (const n of [(m + 11) % 12, (m + 1) % 12]) if (!set.has(n)) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

export type Pick = {
  id: string;
  country: Country;
  inspo: Inspo;
  flag: string;
  /** Why it's suggested this month. */
  kind: "best" | "shoulder";
  bestLabel: string;
  /** Matching vibes, strongest first. */
  matches: Vibe[];
  dailyUsd: number;
  days: number;
  /** Surprise me: the first good month coming up. */
  nextMonth?: number;
};

type Prefs = { traveler_types?: string[] | null; budget_style?: string | null };

function tierOf(p: Prefs) {
  return tierIndex(PROFILE_TO_TIER[p.budget_style ?? "mid"] ?? "comfortable");
}

function toPick(c: Country, kind: Pick["kind"], prefs: Prefs): Pick {
  const inspo = INSPO[c.id];
  const types = new Set(prefs.traveler_types ?? []);
  return {
    id: c.id,
    country: c,
    inspo,
    flag: flag(c.iso2),
    kind,
    bestLabel: bestLabel(inspo.best),
    matches: inspo.vibes.filter((v) => types.has(v)),
    dailyUsd: c.dailyUsd[tierOf(prefs)],
    days: c.days.ideal,
  };
}

/**
 * Places that are lovely in `month`: best-weather months first, then shoulder ("good value") months;
 * within each, the better vibe match wins. `skipCodes` = map codes to leave out (e.g. visited).
 */
export function perfectIn(month: number, prefs: Prefs, opts: { skipCodes?: string[]; limit?: number } = {}): Pick[] {
  const skip = new Set(opts.skipCodes ?? []);
  const picks: Pick[] = [];
  for (const c of COUNTRIES) {
    const inspo = INSPO[c.id];
    if (!inspo || skip.has(c.code)) continue;
    if (inspo.best.includes(month)) picks.push(toPick(c, "best", prefs));
    else if (shoulderOf(inspo.best).includes(month)) picks.push(toPick(c, "shoulder", prefs));
  }
  return picks
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "best" ? -1 : 1) || b.matches.length - a.matches.length || a.country.name.localeCompare(b.country.name))
    .slice(0, opts.limit ?? 6);
}

/**
 * 🎲 Surprise me: a random place that matches at least one vibe (if they have any), fits their budget
 * style (cheaper or equal tier for "shoestring"), is good in the next 6 months, and isn't visited or `avoid`.
 */
export function surprise(prefs: Prefs, opts: { skipCodes?: string[]; avoid?: string[]; from?: number; random?: () => number } = {}): Pick | null {
  const skip = new Set(opts.skipCodes ?? []);
  const avoid = new Set(opts.avoid ?? []);
  const from = opts.from ?? new Date().getMonth();
  const rnd = opts.random ?? Math.random;
  const soon = Array.from({ length: 6 }, (_, k) => (from + 1 + k) % 12);
  const types = new Set(prefs.traveler_types ?? []);
  const shoestring = prefs.budget_style === "shoestring";

  const pool = COUNTRIES.filter((c) => {
    const i = INSPO[c.id];
    if (!i || skip.has(c.code) || avoid.has(c.id)) return false;
    if (types.size && !i.vibes.some((v) => types.has(v))) return false;
    if (shoestring && c.dailyUsd[0] > 90) return false;
    return soon.some((m) => i.best.includes(m));
  });
  if (!pool.length) return null;
  const c = pool[Math.floor(rnd() * pool.length) % pool.length];
  const month = soon.find((m) => INSPO[c.id].best.includes(m))!;
  return { ...toPick(c, "best", prefs), nextMonth: month };
}

/** "You love hiking & culture" style reason. */
export function whyItFits(p: Pick) {
  const words: Record<Vibe, string> = {
    relax: "slow, easy days",
    adventure: "adventure",
    culture: "history & culture",
    foodie: "great food",
    nightlife: "nights out",
    nature: "the outdoors",
  };
  if (!p.matches.length) return `Best from ${p.bestLabel}`;
  const list = p.matches.slice(0, 2).map((m) => words[m]);
  return `You love ${list.join(" and ")}`;
}

export function monthName(m: number) {
  return ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m] ?? MONTHS[m];
}

/** Guide page heroes are at most max-w-4xl (896px) wide; on phones they're full width. */
export const HERO_SIZES = "(min-width: 896px) 896px, 100vw";

/** srcset for a guide country's photo, so phones download a phone-sized file (≈60 KB, not ≈400 KB). */
export function inspoSrcSet(id: string, opts: { hero?: boolean; card?: "16:9" | "4:3" } = {}): string | undefined {
  const u = (UNSPLASH as Record<string, UnsplashPick | undefined>)[id];
  // thumbnails: cropped to the card's shape at the source (a portrait original would otherwise be 3× the bytes)
  // 240/320 steps: the homepage guide cards show at ~80px (≈140px at 1.75×), and 480 was 3× the bytes needed
  if (u && opts.card) return [240, 320, 480, 640, 760].map((w) => `${unsplashUrl(u.raw, w, 55, opts.card)} ${w}w`).join(", ");
  // Unsplash resizes to any width: phone steps at lower quality (looks the same on a phone, far fewer bytes).
  // Guide headers are a wide strip, so they're cropped to 16:9 at the source instead of downloading the full photo.
  if (u) return [480, 720, 960, 1280].map((w) => `${unsplashUrl(u.raw, w, opts.hero ? 60 : 65, opts.hero ? "16:9" : undefined)} ${w}w`).join(", ");
  const ws = [500, 960, 1280] as const;
  const urls = ws.map((w) => inspoPhoto(id, w)?.url);
  if (urls.some((u) => !u) || new Set(urls).size < ws.length) return undefined; // e.g. a small Wikimedia original
  return urls.map((u, k) => `${u} ${ws[k]}w`).join(", ");
}

/**
 * Phone srcset for the dream slideshow (a ~380×460 box on phones): cropped to 4:5 at the source, so a phone
 * downloads the part it shows rather than a full-width landscape photo (≈15–60 KB less per photo).
 * undefined when there's no Unsplash original.
 */
export function slidePhoneSrcSet(id: string): string | undefined {
  const u = (UNSPLASH as Record<string, UnsplashPick | undefined>)[id];
  if (!u) return undefined;
  return [480, 640, 760].map((w) => `${unsplashUrl(u.raw, w, 50, "4:5")} ${w}w`).join(", ");
}

/** Phones get a shorter (2:1) hero than tablets and desktops, matching `aspect-[2/1] sm:aspect-…` on the frame. */
export const PHONE_MEDIA = "(max-width: 639px)";

/**
 * Hero srcsets for a guide country's photo: a 2:1 crop at phone widths (≈60–80 KB) and the 16:9 crop for
 * larger screens. Phone steps include 760, so a 412px phone at 1.75× (721px) doesn't jump to a 960 file.
 * null when there's no Unsplash original (Wikimedia photos keep the single srcset).
 */
export function heroSrcSets(id: string): { phone: string; wide: string } | null {
  const u = (UNSPLASH as Record<string, UnsplashPick | undefined>)[id];
  if (!u) return null;
  return {
    phone: [480, 640, 760, 960].map((w) => `${unsplashUrl(u.raw, w, 50, "2:1")} ${w}w`).join(", "),
    wide: [720, 960, 1280].map((w) => `${unsplashUrl(u.raw, w, 60, "16:9")} ${w}w`).join(", "),
  };
}

/** Photo for a guide country at (up to) `width`: the hand-checked Unsplash pick, else the Wikimedia one. */
export function inspoPhoto(id: string, width: 500 | 960 | 1280 = 1280): CommonsPhoto | null {
  const u = (UNSPLASH as Record<string, UnsplashPick | undefined>)[id];
  if (u) return { url: unsplashUrl(u.raw, width), ...unsplashCredit(u) };
  const i = INSPO[id];
  if (!i?.img) return null;
  return commonsPhoto(i.img, Math.min(width, i.imgMax ?? 1920) as 500 | 960 | 1280);
}
