/**
 * Hand-written day-by-day plans for one city (e.g. /guides/south-korea/seoul-3-day-itinerary).
 * Unlike the country itineraries (built from data), these are written by hand from the user's video briefs: use only
 * the facts in the brief, never add prices, hours or numbers of our own. Every plan needs `sources` or a `checkedNote`.
 * Seoul 3 days matches the "3 Days in Seoul" video (Dec 2026); Tokyo 3 days matches the "3 Days in Tokyo" video
 * (Dec 2026; its prices and hours come from the user's brief, checked December 2026). Keep each in step with its video.
 */
import type { Source } from "./itinerary-extras";

/** `book`: show the plan's tours link (e.g. Klook) next to this stop. */
export type DayStop = { name: string; what: string; book?: boolean };
/** A ready-made partner link from the user (e.g. a Travelpayouts short link); it still goes through /api/out. */
export type PlanLink = { partner: string; url: string };
export type PlanDay = { title: string; area: string; stops: DayStop[] };
export type CityDayPlan = {
  countryId: string;
  /** must match a highlight name in destinations.ts (used for the planner link and budget) */
  city: string;
  days: number;
  /** last content change, YYYY-MM-DD (sitemap lastmod and article dates) */
  updated: string;
  title: string;
  h1: string;
  description: string;
  intro: string;
  routeSentence: string;
  plan: PlanDay[];
  tips: DayStop[];
  faqs: { q: string; a: string }[];
  sources: Source[];
  /** e.g. "Prices and hours checked December 2026; check before you go." */
  checkedNote?: string;
  /** one line on what all the paid tickets cost together */
  ticketBudget?: string;
  /** label for the planner buttons; default "Customise this trip" */
  ctaLabel?: string;
  /** the user's own partner links for this page (instead of the generic search templates) */
  links?: { tours?: PlanLink; esim?: PlanLink };
};

export const CITY_DAY_PLANS: CityDayPlan[] = [
  {
    countryId: "south-korea",
    city: "Seoul",
    days: 3,
    updated: "2026-12-08",
    title: "3 Days in Seoul Itinerary: The Route That Never Backtracks",
    h1: "3 Days in Seoul: A First-Timer's Itinerary",
    description:
      "A 3-day Seoul itinerary that never backtracks: palaces and hanok lanes in old Seoul, Myeongdong and Namsan at sunset, then Hongdae and the Han River.",
    intro:
      "Seoul is big, so this route keeps each day in one part of the city and you never cross it twice. Day 1 is old Seoul, Day 2 is the centre, and Day 3 is the young west side and the river.",
    routeSentence: "Day 1: Gyeongbokgung, Bukchon, Insadong and Gwangjang Market. Day 2: DDP, Myeongdong and Namsan. Day 3: Yeonnam-dong, Hongdae and the Han River.",
    plan: [
      {
        title: "Old Seoul",
        area: "Palaces, hanok lanes and a market",
        stops: [
          { name: "Gyeongbokgung Palace", what: "Seoul's biggest royal palace. Entry is free if you wear hanbok: rent one from the shops near the gate. Closed on Tuesdays." },
          { name: "Royal guard changing ceremony", what: "At the palace's main gate at 10:00 and 14:00 (not on Tuesdays)." },
          { name: "Bukchon Hanok Village", what: "A short walk east. People live here, so keep quiet, and check the visiting hours before you go." },
          { name: "Insadong & Ikseon-dong", what: "Traditional tea and souvenirs in Insadong, then lunch in the alleys of Ikseon-dong." },
          { name: "Cheonggyecheon Stream to Gwangjang Market", what: "Walk east along Cheonggyecheon Stream to Gwangjang Market and order bindaetteok, a crispy mung bean pancake." },
        ],
      },
      {
        title: "Central Seoul",
        area: "DDP, Myeongdong and Namsan",
        stops: [
          { name: "Dongdaemun Design Plaza (DDP)", what: "Free to walk around." },
          { name: "Myeongdong", what: "Skincare shopping in the afternoon. The street food carts come out at dusk." },
          { name: "Namsan & N Seoul Tower", what: "Take the cable car up to N Seoul Tower, and go for sunset." },
        ],
      },
      {
        title: "Young Seoul & the river",
        area: "The west side and the Han River",
        stops: [
          { name: "Yeonnam-dong & Gyeongui Line Forest Park", what: "Coffee in Yeonnam-dong, then walk the Gyeongui Line Forest Park, an old railway turned into a park." },
          { name: "Hongdae", what: "Street performers, vintage shops and photo booths." },
          { name: "Yeouido Hangang Park", what: "Have a picnic with fried chicken on the Han River, like the locals do." },
          { name: "Banpo Bridge Moonlight Rainbow Fountain", what: "Warmer months only, so check the show times before you go." },
        ],
      },
    ],
    tips: [
      { name: "Get a T-money card", what: "Buy one at any convenience store and use it on every subway and bus." },
      { name: "Download Naver Map or KakaoMap", what: "Google Maps doesn't give full directions in Korea." },
    ],
    faqs: [
      { q: "How do you get into Gyeongbokgung Palace for free?", a: "Wear hanbok: entry is free if you do, and the shops near the gate rent them. The palace is closed on Tuesdays." },
      { q: "When is the guard changing ceremony at Gyeongbokgung?", a: "At 10:00 and 14:00 at the main gate, but not on Tuesdays." },
      { q: "Does Google Maps work in Seoul?", a: "Not fully: it doesn't give full directions in Korea. Download Naver Map or KakaoMap instead." },
    ],
    sources: [
      { label: "Royal Palaces and Tombs Center: free admission for hanbok wearers", url: "https://royal.khs.go.kr/ENG/contents/E701000000.do" },
      { label: "Visit Korea: Gyeongbokgung Palace", url: "https://english.visitkorea.or.kr/svc/contents/infoHtmlView.do?vcontsId=124533" },
      { label: "Banpo Bridge Rainbow Fountain guide", url: "https://thesoulofseoul.net/banpo-bridge-moonlight-rainbow-show/" },
      { label: "Why Google Maps lacks directions in Korea", url: "https://www.bgr.com/2207179/why-google-maps-doesnt-work-south-korea/" },
    ],
  },
  {
    countryId: "japan",
    city: "Tokyo",
    days: 3,
    updated: "2026-12-11",
    title: "3 Days in Tokyo: The Smartest First-Timer Itinerary",
    h1: "3 Days in Tokyo: The Smartest First-Timer Itinerary (One Side of the City per Day)",
    description:
      "A 3-day Tokyo itinerary that never backtracks: Asakusa & Akihabara, Meiji Jingu, Harajuku & Shibuya Sky at sunset, then Tsukiji, teamLab & Tokyo Tower.",
    intro:
      "Tokyo is huge, so this plan gives each day one side of the city and never backtracks. Day 1 is old Tokyo in the east, Day 2 is the west side from Meiji Jingu to Shibuya Sky at sunset, and Day 3 is the bay and the centre.",
    routeSentence:
      "Day 1: Senso-ji, Nakamise, Ueno and Akihabara. Day 2: Meiji Jingu, Harajuku, Shibuya and Shibuya Sky. Day 3: Tsukiji, teamLab Planets, Ginza and Tokyo Tower.",
    plan: [
      {
        title: "Old Tokyo",
        area: "The east side: Asakusa, Ueno and Akihabara",
        stops: [
          { name: "Senso-ji", what: "Free. The main hall is open 6:00–17:00 (from 6:30 October to March)." },
          { name: "Nakamise street", what: "The shopping street up to the temple: about 250 m and around 90 shops." },
          { name: "Asakusa Culture & Tourist Information Centre", what: "Its rooftop is free to visit." },
          {
            name: "Lunch: Onigiri Asakusa Yadoroku",
            what: "Onigiri since 1954, with a Michelin Bib Gourmand. Around ¥1,000–2,000. Closed on Sundays, and it closes when the rice runs out.",
          },
          { name: "Ueno Park & Ameyoko", what: "Walk through Ueno Park, then Ameyoko." },
          { name: "Akihabara", what: "Finish the day in Akihabara after dark." },
        ],
      },
      {
        title: "The west side",
        area: "Meiji Jingu, Harajuku and Shibuya (the order matters)",
        stops: [
          {
            name: "Meiji Jingu",
            what: "Go here first: it's free and open from sunrise to sunset, so in winter it closes around 4pm. The Inner Garden costs ¥500.",
          },
          { name: "Harajuku: Takeshita Street & Omotesando", what: "Takeshita Street, then Omotesando." },
          { name: "Shibuya Scramble", what: "Cross the famous Shibuya Scramble." },
          {
            name: "Shibuya Sky at sunset",
            what: "229 m up. Online tickets are ¥2,700 before 15:00 and ¥3,400 from 15:00; at the counter they're ¥300 more.",
            book: true,
          },
          { name: "Dinner at Omoide Yokocho", what: "End the day with dinner at Omoide Yokocho." },
        ],
      },
      {
        title: "The bay & the centre",
        area: "Tsukiji, Toyosu, Ginza and Tokyo Tower",
        stops: [
          { name: "Tsukiji Outer Market", what: "Open 9:00–14:00. Closed on Sundays, public holidays and some Wednesdays." },
          { name: "teamLab Planets Toyosu", what: "From about ¥4,000, with timed tickets and no refunds. You walk through water.", book: true },
          { name: "Ginza", what: "Then on to Ginza." },
          { name: "Tokyo Tower Main Deck", what: "¥1,500, last entry 22:30.", book: true },
        ],
      },
    ],
    tips: [
      { name: "Cherry blossoms", what: "Late March to early April; full bloom lasts about a week." },
      { name: "Narita → Ueno", what: "Keisei Skyliner: ¥2,580, about 41 minutes." },
      { name: "Haneda → Shibuya or Shinjuku", what: "Keikyu line plus the JR Yamanote line: about ¥500–600, 30–40 minutes." },
      { name: "Welcome Suica", what: "Sold at Narita and Haneda airports. Valid for 28 days, and the balance isn't refundable." },
      { name: "Where to stay", what: "Shinjuku or Shibuya for nightlife on the west side, or Asakusa or Ueno: quieter, cheaper and on the Skyliner side." },
    ],
    faqs: [
      { q: "How much are the tickets for 3 days in Tokyo?", a: "About ¥8,000–9,000 for all the paid tickets in this plan. Senso-ji and Meiji Jingu itself are free." },
      { q: "How do I get from Narita to Tokyo?", a: "The Keisei Skyliner goes to Ueno: ¥2,580, about 41 minutes." },
      { q: "When are the cherry blossoms in Tokyo?", a: "Late March to early April. Full bloom lasts about a week." },
    ],
    sources: [],
    checkedNote: "Prices and hours checked December 2026; check before you go.",
    ticketBudget: "About ¥8,000–9,000 for all the paid tickets above.",
    ctaLabel: "Copy this itinerary into my planner",
    links: {
      tours: { partner: "klook", url: "https://klook.tpk.lv/zIQ7t0iw" },
      esim: { partner: "airalo", url: "https://airalo.tpk.lv/9KEpeEFo" },
    },
  },
];

export const dayPlanSlug = (p: Pick<CityDayPlan, "city" | "days">) => `${p.city.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${p.days}-day-itinerary`;
export const dayPlanPath = (p: CityDayPlan) => `/guides/${p.countryId}/${dayPlanSlug(p)}`;
export const dayPlanBySlug = (countryId: string, slug: string) => CITY_DAY_PLANS.find((p) => p.countryId === countryId && dayPlanSlug(p) === slug) ?? null;
export const dayPlansFor = (countryId: string) => CITY_DAY_PLANS.filter((p) => p.countryId === countryId);
