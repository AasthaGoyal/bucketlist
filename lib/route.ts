/**
 * Order places into a sensible one-way route (no zig-zagging):
 * nearest-neighbour from a starting point, then 2-opt to untangle crossings.
 * Open path: we don't need to return to the start.
 */
export type Pt = { lat: number; lng: number };

/** Great-circle distance in km. */
export function km(a: Pt, b: Pt) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function pathLength(points: Pt[], from?: Pt | null) {
  let total = from && points[0] ? km(from, points[0]) : 0;
  for (let i = 1; i < points.length; i++) total += km(points[i - 1], points[i]);
  return total;
}

/**
 * Returns the items in travel order.
 * @param from where the traveller arrives from (previous stop, or the country's gateway city). The route
 *             starts at the item nearest to it.
 */
export function orderRoute<T extends Pt>(items: T[], from?: Pt | null): T[] {
  if (items.length <= 2 && !from) return [...items];
  const left = [...items];
  const route: T[] = [];
  let cur: Pt | null = from ?? null;
  if (!cur) {
    route.push(left.shift()!);
    cur = route[0];
  }
  while (left.length) {
    let bi = 0;
    for (let i = 1; i < left.length; i++) if (km(cur!, left[i]) < km(cur!, left[bi])) bi = i;
    cur = left.splice(bi, 1)[0];
    route.push(cur as T);
  }
  return twoOpt(route, from ?? null);
}

/** Reverse segments while that shortens the (open) path (cost includes the hop from the arrival point). */
function twoOpt<T extends Pt>(route: T[], from: Pt | null): T[] {
  const r = [...route];
  let improved = true;
  let guard = 0;
  while (improved && guard++ < 50) {
    improved = false;
    for (let i = 0; i < r.length - 1; i++) {
      for (let k = i + 1; k < r.length; k++) {
        const candidate = [...r.slice(0, i), ...r.slice(i, k + 1).reverse(), ...r.slice(k + 1)];
        if (pathLength(candidate, from) + 1e-6 < pathLength(r, from)) {
          r.splice(0, r.length, ...candidate);
          improved = true;
        }
      }
    }
  }
  return r;
}
