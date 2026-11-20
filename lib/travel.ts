/**
 * Rough travel time between two stops of a day, from straight-line distance (no paid routing API).
 * Streets add ~30% to the straight line. Walk if ≤ 2 km, else local transit / taxi, else a longer trip.
 */
import { km, type Pt } from "./route";

export type TravelHint = { mode: "walk" | "transit" | "long"; emoji: string; minutes: number; km: number; label: string };

const DETOUR = 1.3;
const WALK_KMH = 4.5;
const CITY_KMH = 22; // average door-to-door incl. waiting
const INTERCITY_KMH = 70;

type MaybePt = { lat?: number | null; lng?: number | null };

export function travelHint(a: MaybePt | null | undefined, b: MaybePt | null | undefined): TravelHint | null {
  if (a?.lat == null || a?.lng == null || b?.lat == null || b?.lng == null) return null;
  const d = km(a as Pt, b as Pt) * DETOUR;
  if (d < 0.08) return null; // same place
  if (d <= 2) {
    const minutes = Math.max(1, Math.round((d / WALK_KMH) * 60));
    return { mode: "walk", emoji: "🚶", minutes, km: d, label: `${minutes} min walk` };
  }
  if (d <= 40) {
    const minutes = Math.round(8 + (d / CITY_KMH) * 60);
    return { mode: "transit", emoji: "🚇", minutes, km: d, label: `~${roundNice(minutes)} min by transit/taxi` };
  }
  const minutes = Math.round(20 + (d / INTERCITY_KMH) * 60);
  return { mode: "long", emoji: "🚆", minutes, km: d, label: `~${hours(minutes)} away: a long hop for one day` };
}

function roundNice(m: number) {
  return m < 20 ? m : Math.round(m / 5) * 5;
}

function hours(m: number) {
  const h = Math.floor(m / 60);
  const r = Math.round((m % 60) / 15) * 15;
  return r === 60 ? `${h + 1} h` : r ? `${h} h ${r} min` : `${h} h`;
}
