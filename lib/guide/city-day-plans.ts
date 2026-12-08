/**
 * Hand-written day-by-day plans for one city (e.g. /guides/south-korea/seoul-3-day-itinerary).
 * Unlike the country itineraries (built from data), these are written by hand, so every fact here needs a source
 * in `sources`. Avoid prices and exact opening hours that change often; say "check before you go" instead.
 * Seoul 3 days matches the "3 Days in Seoul" YouTube video (Dec 2026) exactly: use only the facts from the video brief,
 * no extra prices, hours or numbers. Keep the two in step.
 */
import type { Source } from "./itinerary-extras";

export type DayStop = { name: string; what: string };
export type PlanDay = { title: string; area: string; stops: DayStop[] };
export type CityDayPlan = {
  countryId: string;
  /** must match a highlight name in destinations.ts (used for the planner link and budget) */
  city: string;
  days: number;
  title: string;
  h1: string;
  description: string;
  intro: string;
  routeSentence: string;
  plan: PlanDay[];
  tips: DayStop[];
  faqs: { q: string; a: string }[];
  sources: Source[];
};

export const CITY_DAY_PLANS: CityDayPlan[] = [
  {
    countryId: "south-korea",
    city: "Seoul",
    days: 3,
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
];

export const dayPlanSlug = (p: Pick<CityDayPlan, "city" | "days">) => `${p.city.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${p.days}-day-itinerary`;
export const dayPlanPath = (p: CityDayPlan) => `/guides/${p.countryId}/${dayPlanSlug(p)}`;
export const dayPlanBySlug = (countryId: string, slug: string) => CITY_DAY_PLANS.find((p) => p.countryId === countryId && dayPlanSlug(p) === slug) ?? null;
export const dayPlansFor = (countryId: string) => CITY_DAY_PLANS.filter((p) => p.countryId === countryId);
