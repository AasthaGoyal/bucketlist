"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { fitBox, pinchStep, zoomAround, type Pt } from "@/lib/map-gestures";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, Geometry } from "geojson";
import world from "world-atlas/countries-110m.json";

export type CountryFeature = Feature<Geometry, { name: string }> & { id: string };
export type Pin = { id: string; lat: number; lng: number; status: "want" | "visited"; label: string };

const W = 960;
const H = 500;

const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
export const COUNTRIES: CountryFeature[] = (
  feature(topo, topo.objects.countries).features as CountryFeature[]
).map((f) => ({ ...f, id: String(f.id ?? f.properties.name) }));

export function WorldMap({
  statusById,
  pins,
  selectedId,
  onSelect,
  focusId,
}: {
  statusById: Map<string, "want" | "visited">;
  pins: Pin[];
  selectedId: string | null;
  onSelect: (c: CountryFeature) => void;
  /** Zoom to this country (e.g. picked from search). */
  focusId?: { id: string; n: number } | null;
}) {
  const projection = useMemo(() => geoNaturalEarth1().fitSize([W, H], { type: "Sphere" }), []);
  const path = useMemo(() => geoPath(projection), [projection]);
  const paths = useMemo(() => COUNTRIES.map((c) => ({ c, d: path(c) ?? "" })), [path]);

  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<{ name: string; x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  // touch: every finger on the map, for pinch-to-zoom; and the last tap, for double-tap zoom
  const fingers = useRef(new Map<number, Pt>());
  const pinched = useRef(false);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);

  function zoom(factor: number, cx = W / 2, cy = H / 2) {
    setView((v) => clamp(zoomAround(v, factor, cx, cy, 1, 12)));
  }

  // zoom to a country picked from the search box
  useEffect(() => {
    if (!focusId) return;
    const c = COUNTRIES.find((x) => x.id === focusId.id);
    if (!c) return;
    setView(clamp(fitBox(path.bounds(c) as [[number, number], [number, number]], W, H, 0.3, 10)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId]);
  function clamp(v: { k: number; x: number; y: number }) {
    return { k: v.k, x: Math.min(0, Math.max(W - W * v.k, v.x)), y: Math.min(0, Math.max(H - H * v.k, v.y)) };
  }
  function toSvg(e: React.PointerEvent | React.WheelEvent) {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  return (
    <div className="relative overflow-hidden rounded-[28px] border-4 border-white shadow-[0_10px_30px_rgba(11,58,126,0.14)]" style={{ background: "var(--ocean)" }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-none select-none"
        onWheel={(e) => {
          const p = toSvg(e);
          zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, p.x, p.y);
        }}
        onPointerDown={(e) => {
          const p = toSvg(e);
          fingers.current.set(e.pointerId, p);
          if (fingers.current.size >= 2) {
            // second finger down: pinch, not pan (and don't treat it as a tap on a country)
            pinched.current = true;
            drag.current = null;
            return;
          }
          pinched.current = false;
          drag.current = { ...p, moved: false };
        }}
        onPointerMove={(e) => {
          const p = toSvg(e);
          const before = fingers.current.get(e.pointerId);
          if (before) fingers.current.set(e.pointerId, p);
          if (fingers.current.size >= 2 && before) {
            const [a, b] = [...fingers.current.entries()];
            const other = a[0] === e.pointerId ? b[1] : a[1];
            const st = pinchStep([before, other], [p, other]);
            setView((v) => {
              const z = zoomAround(v, st.factor, st.cx, st.cy, 1, 12);
              return clamp({ ...z, x: z.x + st.dx, y: z.y + st.dy });
            });
            return;
          }
          if (!drag.current) return;
          const dx = p.x - drag.current.x;
          const dy = p.y - drag.current.y;
          if (Math.abs(dx) + Math.abs(dy) > 3) drag.current.moved = true;
          if (drag.current.moved) {
            setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }));
            drag.current.x = p.x;
            drag.current.y = p.y;
          }
        }}
        onPointerUp={(e) => {
          const p = toSvg(e);
          const wasTap = !pinched.current && drag.current && !drag.current.moved;
          fingers.current.delete(e.pointerId);
          // double-tap (phones) zooms in on that spot
          if (wasTap && e.pointerType === "touch") {
            const now = Date.now();
            const lt = lastTap.current;
            if (lt && now - lt.t < 320 && Math.hypot(lt.x - p.x, lt.y - p.y) < 30) {
              zoom(1.8, p.x, p.y);
              lastTap.current = null;
            } else lastTap.current = { t: now, x: p.x, y: p.y };
          }
          setTimeout(() => {
            if (fingers.current.size === 0) {
              drag.current = null;
              pinched.current = false;
            }
          }, 0);
        }}
        onPointerCancel={(e) => {
          fingers.current.delete(e.pointerId);
          drag.current = null;
        }}
        onDoubleClick={(e) => {
          const r = svgRef.current!.getBoundingClientRect();
          zoom(1.8, ((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H);
        }}
        onPointerLeave={(e) => {
          fingers.current.delete(e.pointerId);
          if (fingers.current.size === 0) drag.current = null;
          setHover(null);
        }}
      >
        <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
          {paths.map(({ c, d }) => {
            const s = statusById.get(c.id);
            const fill = s === "visited" ? "var(--leaf)" : s === "want" ? "var(--sun)" : "var(--land)";
            return (
              <path
                key={c.id}
                d={d}
                fill={fill}
                stroke={selectedId === c.id ? "var(--brand)" : "#ffffff"}
                strokeWidth={(selectedId === c.id ? 1.6 : 0.5) / view.k}
                className="cursor-pointer transition-[fill] duration-300 hover:brightness-95"
                onClick={() => !drag.current?.moved && !pinched.current && onSelect(c)}
                onPointerMove={(e) => {
                  const r = svgRef.current!.getBoundingClientRect();
                  setHover({ name: c.properties.name, x: e.clientX - r.left, y: e.clientY - r.top });
                }}
              />
            );
          })}
          {pins.map((p) => {
            const xy = projection([p.lng, p.lat]);
            if (!xy) return null;
            return (
              <g key={p.id} transform={`translate(${xy[0]},${xy[1]}) scale(${1 / view.k})`} pointerEvents="none">
                <circle r={6} fill={p.status === "visited" ? "var(--leaf)" : "var(--pin)"} stroke="white" strokeWidth={2} />
              </g>
            );
          })}
        </g>
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white shadow"
          style={{ left: hover.x + 12, top: hover.y + 12 }}
        >
          {hover.name}
        </div>
      )}

      <div className="absolute bottom-3 right-3 flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <button className="px-4 py-2 text-xl hover:bg-surface-2 md:px-3 md:py-1.5 md:text-lg" onClick={() => zoom(1.6)} aria-label="Zoom in">+</button>
        <button className="border-t border-line px-4 py-2 text-xl hover:bg-surface-2 md:px-3 md:py-1.5 md:text-lg" onClick={() => zoom(1 / 1.6)} aria-label="Zoom out">−</button>
      </div>
      <div className="absolute bottom-3 left-3 flex gap-3 rounded-xl border border-line bg-surface/90 px-3 py-2 text-xs font-medium">
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full" style={{ background: "var(--leaf)" }} />Been there</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full" style={{ background: "var(--sun)" }} />Bucket list</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full" style={{ background: "var(--pin)" }} />Place</span>
      </div>
    </div>
  );
}
