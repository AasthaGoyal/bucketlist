/**
 * Hand-written day-by-day plans for one city (e.g. /guides/south-korea/seoul-3-day-itinerary).
 * Unlike the country itineraries (built from data), these are written by hand, so every fact here needs a source
 * in `sources`. Avoid prices and exact opening hours that change often; say "check before you go" instead.
 * Seoul 3 days matches the route in the "3 Days in Seoul" YouTube video (Dec 2026): keep the two in step.
 */
import type { Source } from "./itinerary-extras";

export type DayStop = { name: string; what: string };
export type PlanDay = { title: string; area: string; summary: string; stops: DayStop[] };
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
    title: "Seoul 3-day itinerary: palaces, markets & the Han River",
    h1: "3 days in Seoul: the route that never backtracks",
    description:
      "A 3-day Seoul itinerary with no backtracking: palaces and hanok lanes, then markets and Namsan at sunset, then Hongdae & the Han River. Free palace tip inside.",
    intro:
      "Seoul is huge, and you can lose half a day crossing it. This plan keeps each day in one part of the city: old Seoul's palaces and hanok streets on day 1, the centre's markets, shopping and best view on day 2, and the young west side and the river on day 3.",
    routeSentence: "Day 1: Gyeongbokgung, Bukchon, Insadong and Gwangjang Market. Day 2: Dongdaemun, Myeongdong and Namsan. Day 3: Yeonnam-dong, Hongdae and the Han River.",
    plan: [
      {
        title: "Old Seoul",
        area: "Jongno, north of the centre",
        summary: "Palaces, hanok houses, tea and a market dinner, all within walking distance.",
        stops: [
          {
            name: "Gyeongbokgung Palace",
            what:
              "Seoul's biggest royal palace. Rent a hanbok (traditional Korean dress) at one of the shops near the gate and you get in free. It's closed on Tuesdays. Be at the main gate for 10:00, when the royal guard changing ceremony starts; there's a second one at 14:00.",
          },
          {
            name: "Bukchon Hanok Village",
            what:
              "A short walk east: a hillside of traditional tiled-roof hanok houses where people still live, so keep your voice down. Visitors are only allowed in the busiest lanes in the daytime (10:00–17:00), so go after the palace, not in the evening.",
          },
          {
            name: "Insadong & Ikseon-dong",
            what: "Head downhill to Insadong for traditional tea houses and souvenirs, then get lost in the tiny alleys of Ikseon-dong for lunch.",
          },
          {
            name: "Cheonggyecheon stream to Gwangjang Market",
            what:
              "Walk along Cheonggyecheon, the stream through the middle of downtown, and follow it east to Gwangjang Market. Grab a seat at a stall and order bindaetteok, a crispy mung bean pancake.",
          },
        ],
      },
      {
        title: "Central Seoul",
        area: "Dongdaemun, Myeongdong & Namsan",
        summary: "Architecture, shopping, street food and the best view in the city.",
        stops: [
          { name: "Dongdaemun Design Plaza", what: "A curving silver building that looks like a spaceship landed in the city. It's free to walk around outside." },
          { name: "Myeongdong", what: "Seoul's skincare and shopping street. Shop through the afternoon; as it gets dark the street food carts roll out, so come hungry." },
          { name: "Namsan & N Seoul Tower", what: "Take the Namsan cable car up to N Seoul Tower and time it for sunset, for the view over the whole city." },
        ],
      },
      {
        title: "Young Seoul & the river",
        area: "Mapo (west) & the Han River",
        summary: "Cafés, a railway park, buskers and an evening by the river.",
        stops: [
          { name: "Yeonnam-dong & Gyeongui Line Forest Park", what: "Start with coffee in Yeonnam-dong and walk the Gyeongui Line Forest Park, an old railway line turned into a long park." },
          { name: "Hongdae", what: "Follow the park into Hongdae for street performers, vintage shops and photo booths." },
          { name: "Yeouido Hangang Park", what: "In the afternoon, do what locals do on the Han River: sit on a mat with fried chicken and a cold drink and watch the river." },
          {
            name: "Banpo Bridge Moonlight Rainbow Fountain",
            what: "In the warmer months (usually April to October), end at Banpo Bridge for the fountain show. Check the show times before you go: it doesn't run all year and is cancelled in strong wind or rain.",
          },
        ],
      },
    ],
    tips: [
      { name: "Get a T-money card", what: "Buy one at any convenience store and tap it on every subway and bus." },
      { name: "Use Naver Map or KakaoMap", what: "Google Maps doesn't give full walking or driving directions in Korea, so download one of the Korean map apps." },
    ],
    faqs: [
      {
        q: "Is 3 days enough for Seoul?",
        a: "Yes for a first look: 3 days covers the palaces, the main markets and neighbourhoods, and the river if each day stays in one part of the city like this plan. We suggest about 4 days for Seoul in a South Korea trip, so add a day if you want a day trip or more time to shop.",
      },
      {
        q: "How do you get into Gyeongbokgung Palace for free?",
        a: "Wear a hanbok: visitors in traditional or modern hanbok (both a top and a skirt or trousers) get in free, and shops near the palace gate rent them. The palace is closed on Tuesdays. The rules and prices can change, so check the palaces' admission page before you go.",
      },
      {
        q: "When is the guard changing ceremony at Gyeongbokgung?",
        a: "At 10:00 and 14:00 at the main gate, every day the palace is open (it's closed on Tuesdays). Each ceremony lasts about 20 minutes.",
      },
    ],
    sources: [
      { label: "Royal Palaces and Tombs Center: free admission for hanbok wearers", url: "https://royal.khs.go.kr/ENG/contents/E701000000.do" },
      { label: "Visit Korea: Gyeongbokgung Palace", url: "https://english.visitkorea.or.kr/svc/contents/infoHtmlView.do?vcontsId=124533" },
      { label: "Korea Times: Bukchon closes to tourists after 5 pm", url: "https://www.koreatimes.co.kr/amp/lifestyle/travel-food/20260215/why-seouls-bukchon-hanok-village-now-closes-to-tourists-after-5-pm/" },
      { label: "Banpo Bridge Rainbow Fountain guide", url: "https://thesoulofseoul.net/banpo-bridge-moonlight-rainbow-show/" },
      { label: "Why Google Maps lacks directions in Korea", url: "https://www.bgr.com/2207179/why-google-maps-doesnt-work-south-korea/" },
    ],
  },
];

export const dayPlanSlug = (p: Pick<CityDayPlan, "city" | "days">) => `${p.city.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${p.days}-day-itinerary`;
export const dayPlanPath = (p: CityDayPlan) => `/guides/${p.countryId}/${dayPlanSlug(p)}`;
export const dayPlanBySlug = (countryId: string, slug: string) => CITY_DAY_PLANS.find((p) => p.countryId === countryId && dayPlanSlug(p) === slug) ?? null;
export const dayPlansFor = (countryId: string) => CITY_DAY_PLANS.filter((p) => p.countryId === countryId);
