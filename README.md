# Bucketlist 🌍

A bucket-list map plus personalised itineraries built for the kind of traveler you are. Every place is
checked against **live** Google reviews, so you don't get the same stale top 10.

- **🧭 Explore before you plan:** add countries or cities (e.g. Switzerland, Paris, Italy) and see how long people stay, typical daily budgets (backpacker / comfortable / luxury, approximate), season boxes and a 12-month weather strip built from 10 years of real weather, and the best months to go. Pick places, days and a start date (with warnings for poor months), then build one multi-stop trip.
- **✨ Vibe quiz:** a six-question quiz builds your traveler profile (relaxer, adventurer, foodie…, plus pace and budget).
- **🗺️ World map:** tap countries to mark them *want* (yellow) or *visited* (green), pin specific places, and track the percentage of the world you've seen.
- **🧳 AI itineraries:** destination + days + budget + your profile → a day-by-day plan.
  The AI (Gemini by default) researches with a `search_places` tool. Each result is filtered server-side (open, ≥4.0★, ≥50 reviews, reviewed in the last 12 months), and the final plan may only use vetted places.
- **🗂️ Plan board:** drag cards between days, swap a stop for a similar one, lock favourites, add your own, and change the time of day.
- **👀 At a glance:** every day on one screen, plus a map of the stops and your flights/hotel overlaid.
- **✈️🏨 Bookings:** paste a confirmation email or upload a PDF/screenshot. AI extracts the details, you confirm them, and they appear on the timeline.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind v4 · Supabase (auth, Postgres, storage) · Google Gemini (free tier; Claude optional) ·
Google Places API (New) · dnd-kit · d3-geo · MapLibre + OpenFreeMap tiles (no key needed) · Motion

## Setup

1. **Node 22+**: `nvm use` (reads `.nvmrc`).
2. **Install**: `npm install`
3. **Supabase**: create a project at supabase.com, then:
   - SQL editor → run `supabase/migrations/001_init.sql`, then `002_explore_stops.sql`
   - Auth → URL configuration → add `http://localhost:4321/auth/callback` to the redirect URLs
   - (optional) Auth → Providers → enable Google
4. **Google Places**: in Google Cloud, enable **Places API (New)** and create an API key (server-side only).
5. **Gemini**: create a free API key at https://aistudio.google.com/apikey (no card needed).
6. `cp .env.example .env.local` and fill in the Supabase, Gemini and Google Places values.
7. `npm run dev` → http://localhost:4321

## Scripts

| | |
|---|---|
| `npm run dev` | dev server |
| `npm run build` | production build |
| `npm test` | unit tests (freshness filter, drag/drop reordering, booking timeline, AI-output guard) |
| `npm run lint` | eslint |

## How the itinerary is built

```
profile + trip ──▶ AI (research, function calling) ──search_places──▶ Google Places
                                     ▲                                    │
                                     └── only vetted places ◀── freshness filter (lib/places.ts)
                    │
                    ▼
       AI (structured JSON output → ItinerarySchema)
                    │
                    ▼
     sanitizeItinerary(): drop any place_id that wasn't vetted
                    │
                    ▼
            itinerary_items table → board
```

Key files: `lib/ai/` (`gemini.ts`, `claude.ts`, `rules.ts` no-AI engine, `index.ts` provider switch + fallback), `lib/places.ts` (Places client and filters),
`lib/schemas.ts` (zod schemas), `app/api/*` (routes), `components/itinerary/*` (board, glance, bookings).

## Explore data

- **Weather:** Open-Meteo historical archive (free, no key): 10 years of daily data → monthly normals, cached per ~10 km in `climate_cache`. Logic in `lib/climate.ts`.
- **Budgets, suggested days, top places, busy months:** the built-in guide in `lib/guide/destinations.ts` (about 45 countries plus their top places). These are general estimates, not live prices.
- **Currency:** ECB reference rates via Frankfurter (free, no key), with a fixed fallback table (`lib/fx.ts`).
- Places not in the guide still work through Open-Meteo geocoding (weather + best time; budget taken from the country if it's in the guide).

## AI providers

Set `AI_PROVIDER` in `.env.local`:

| Value | What it uses | Notes |
|---|---|---|
| `gemini` (default) | Google Gemini free tier | No card. Has daily limits; free-tier prompts may be used by Google to improve its products. |
| `claude` | Anthropic API (`claude-opus-5-5`) | Needs `ANTHROPIC_API_KEY` and credits. |
| `rules` | No AI | Deterministic engine (`lib/ai/rules.ts`): interest-based searches, geographic day clustering, pace templates. Can't read booking emails, so bookings are entered manually. |

If the AI is out of quota or unavailable, itineraries and swaps automatically fall back to `rules`, and the app shows a small notice.

## Costs to know about

- Each itinerary is roughly 2–10 AI requests plus 8–15 Places text searches. The field mask includes reviews, which Google bills at a higher Places tier; Google's free monthly allowance normally covers personal use.
- Swapping a card is 1 Places search plus 1 small AI request.
- Generating can take 1–2 minutes; the route allows up to 300 s (`maxDuration`).
