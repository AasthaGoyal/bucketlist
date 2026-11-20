/**
 * Pure helpers for the maps: journey lines between stops, a day's route in visiting order,
 * curved flight arcs and Google Maps directions links (free deep links, no API).
 */
import type { LegKind } from "./transport";
import { travelHint, type TravelHint } from "./travel";

export type LngLat = [number, number];
type MaybePt = { lat?: number | null; lng?: number | null };

/** A gently curved arc for flights (quadratic bezier bulging to the left of the path). */
export function flightArc(a: { lat: number; lng: number }, b: { lat: number; lng: number }, steps = 24): LngLat[] {
  const mx = (a.lng + b.lng) / 2;
  const my = (a.lat + b.lat) / 2;
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const bulge = 0.2;
  const cx = mx - dy * bulge;
  const cy = my + dx * bulge;
  const out: LngLat[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (1 - t) * (1 - t) * a.lng + 2 * (1 - t) * t * cx + t * t * b.lng;
    const y = (1 - t) * (1 - t) * a.lat + 2 * (1 - t) * t * cy + t * t * b.lat;
    out.push([x, y]);
  }
  return out;
}

export type LegStyle = { color: string; dash: number[] | null; width: number };

/** How each kind of journey is drawn. */
export function legStyle(kind: LegKind | null | undefined): LegStyle {
  switch (kind) {
    case "scenic":
      return { color: "#2a9d8f", dash: null, width: 5 };
    case "train":
    case "highspeed":
      return { color: "#4c7bd9", dash: null, width: 3.5 };
    case "ferry":
      return { color: "#3cbfae", dash: [0.6, 1.6], width: 3 };
    case "flight":
      return { color: "#a05cd6", dash: [2, 2], width: 2.5 };
    case "bus":
      return { color: "#e08a2b", dash: [3, 1.5], width: 3 };
    default:
      return { color: "#dd4311", dash: [2, 1.5], width: 3 };
  }
}

export const LEG_LEGEND: { kind: LegKind; label: string }[] = [
  { kind: "scenic", label: "🌄 Scenic train" },
  { kind: "train", label: "🚆 Train" },
  { kind: "ferry", label: "⛴️ Ferry" },
  { kind: "flight", label: "✈️ Flight" },
  { kind: "bus", label: "🚌 Bus / car" },
];

/** GeoJSON for the journeys between consecutive stops (flights curved). */
export function legFeatures(stops: { lat: number; lng: number }[], kinds: (LegKind | null)[]): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];
  for (let i = 1; i < stops.length; i++) {
    const kind = kinds[i - 1] ?? null;
    const a = stops[i - 1];
    const b = stops[i];
    const coords: LngLat[] = kind === "flight" ? flightArc(a, b) : [[a.lng, a.lat], [b.lng, b.lat]];
    const st = legStyle(kind);
    features.push({
      type: "Feature",
      properties: { kind: kind ?? "unknown", color: st.color, width: st.width, dashed: st.dash ? 1 : 0, index: i - 1 },
      geometry: { type: "LineString", coordinates: coords },
    });
  }
  return { type: "FeatureCollection", features };
}

export type RouteStep<T> = { item: T; n: number; hintFromPrev: TravelHint | null };

/** A day's stops in visiting order with numbers and the travel hint from the previous stop. */
export function dayRoute<T extends MaybePt>(items: T[]): RouteStep<T>[] {
  const located = items.filter((i) => i.lat != null && i.lng != null);
  return located.map((item, k) => ({ item, n: k + 1, hintFromPrev: k > 0 ? travelHint(located[k - 1], item) : null }));
}

/** Google Maps directions through up to 10 points (origin, ≤8 waypoints, destination). */
export function directionsUrl(points: { lat: number; lng: number }[], mode: "walking" | "transit" | "driving" = "walking") {
  if (points.length < 2) return null;
  const pts = points.slice(0, 10);
  const f = (p: { lat: number; lng: number }) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
  const params = new URLSearchParams({ api: "1", origin: f(pts[0]), destination: f(pts[pts.length - 1]), travelmode: mode });
  if (pts.length > 2) params.set("waypoints", pts.slice(1, -1).map(f).join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Walking if every hop is a walk, else transit. */
export function bestDirectionsMode(steps: { hintFromPrev: TravelHint | null }[]): "walking" | "transit" {
  return steps.every((s) => !s.hintFromPrev || s.hintFromPrev.mode === "walk") ? "walking" : "transit";
}
