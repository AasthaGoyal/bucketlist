/** Pure helpers for the Dream map's touch gestures and country search (unit-tested). */
export type Pt = { x: number; y: number };
export type View = { k: number; x: number; y: number };

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Two fingers moved from `prev` to `next`: how much to zoom, around which point, and how far to pan. */
export function pinchStep(prev: [Pt, Pt], next: [Pt, Pt]) {
  const d0 = dist(prev[0], prev[1]);
  const d1 = dist(next[0], next[1]);
  const m0 = mid(prev[0], prev[1]);
  const m1 = mid(next[0], next[1]);
  return { factor: d0 > 0 ? d1 / d0 : 1, cx: m1.x, cy: m1.y, dx: m1.x - m0.x, dy: m1.y - m0.y };
}

/** Zoom `v` by `factor` around (cx, cy), keeping k within [min, max]. */
export function zoomAround(v: View, factor: number, cx: number, cy: number, min = 1, max = 12): View {
  const k = Math.min(max, Math.max(min, v.k * factor));
  const f = k / v.k;
  return { k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f };
}

/** A view that frames the box [[x0,y0],[x1,y1]] (map units) inside a W×H map, with some padding. */
export function fitBox(box: [[number, number], [number, number]], W: number, H: number, pad = 0.25, max = 8): View {
  const [[x0, y0], [x1, y1]] = box;
  const bw = Math.max(1, x1 - x0);
  const bh = Math.max(1, y1 - y0);
  const k = Math.min(max, Math.max(1, Math.min(W / (bw * (1 + pad * 2)), H / (bh * (1 + pad * 2)))));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { k, x: W / 2 - cx * k, y: H / 2 - cy * k };
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Country names matching what's typed: whole-name starts first, then word starts, then anywhere. */
export function matchCountries<T extends { name: string }>(q: string, list: T[], limit = 8): T[] {
  const n = norm(q);
  if (!n) return [];
  const score = (name: string) => {
    const x = norm(name);
    if (x.startsWith(n)) return 3;
    if (x.split(/[\s-]+/).some((w) => w.startsWith(n))) return 2;
    return n.length >= 3 && x.includes(n) ? 1 : 0;
  };
  return list
    .map((c) => ({ c, s: score(c.name) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.c.name.localeCompare(b.c.name))
    .slice(0, limit)
    .map((x) => x.c);
}
