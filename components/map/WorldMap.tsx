"use client";
import { useMemo, useRef, useState } from "react";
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
}: {
  statusById: Map<string, "want" | "visited">;
  pins: Pin[];
  selectedId: string | null;
  onSelect: (c: CountryFeature) => void;
}) {
  const projection = useMemo(() => geoNaturalEarth1().fitSize([W, H], { type: "Sphere" }), []);
  const path = useMemo(() => geoPath(projection), [projection]);
  const paths = useMemo(() => COUNTRIES.map((c) => ({ c, d: path(c) ?? "" })), [path]);

  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<{ name: string; x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  function zoom(factor: number, cx = W / 2, cy = H / 2) {
    setView((v) => {
      const k = Math.min(8, Math.max(1, v.k * factor));
      const f = k / v.k;
      return clamp({ k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f });
    });
  }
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
          drag.current = { ...toSvg(e), moved: false };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const p = toSvg(e);
          const dx = p.x - drag.current.x;
          const dy = p.y - drag.current.y;
          if (Math.abs(dx) + Math.abs(dy) > 3) drag.current.moved = true;
          if (drag.current.moved) {
            setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }));
            drag.current.x = p.x;
            drag.current.y = p.y;
          }
        }}
        onPointerUp={() => setTimeout(() => (drag.current = null), 0)}
        onPointerLeave={() => {
          drag.current = null;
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
                onClick={() => !drag.current?.moved && onSelect(c)}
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
        <button className="px-3 py-1.5 text-lg hover:bg-surface-2" onClick={() => zoom(1.5)} aria-label="Zoom in">+</button>
        <button className="border-t border-line px-3 py-1.5 text-lg hover:bg-surface-2" onClick={() => zoom(1 / 1.5)} aria-label="Zoom out">−</button>
      </div>
      <div className="absolute bottom-3 left-3 flex gap-3 rounded-xl border border-line bg-surface/90 px-3 py-2 text-xs font-medium">
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full" style={{ background: "var(--leaf)" }} />Been there</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full" style={{ background: "var(--sun)" }} />Bucket list</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full" style={{ background: "var(--pin)" }} />Place</span>
      </div>
    </div>
  );
}
