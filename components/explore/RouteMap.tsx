"use client";
import { useEffect, useRef } from "react";
import { maplibregl } from "@/lib/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import type { LegKind } from "@/lib/transport";
import { LEG_LEGEND, legFeatures, legStyle } from "@/lib/map";
import { useFullscreen } from "@/lib/useFullscreen";

// Free, keyless vector tiles (OpenFreeMap).
const STYLE = "https://tiles.openfreemap.org/styles/liberty";

export type RouteStop = { key: string; name: string; flag: string; days: number; lat: number; lng: number };

/** The whole trip as one line: numbered stops in travel order. */
export function RouteMap({ stops, modes = [] }: { stops: RouteStop[]; modes?: (LegKind | null)[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const ready = useRef(false);
  const fs = useFullscreen<HTMLDivElement>();
  const latest = useRef({ stops, modes });
  latest.current = { stops, modes };

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = new maplibregl.Map({ container: el.current, style: STYLE, center: [10, 46], zoom: 3, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => {
      m.addSource("route", { type: "geojson", data: legFeatures([], []) });
      // solid lines (trains) and dashed lines (flights, ferries, buses, unknown) need separate layers
      m.addLayer({
        id: "route-solid",
        type: "line",
        source: "route",
        filter: ["==", ["get", "dashed"], 0],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": ["get", "color"], "line-width": ["get", "width"] },
      });
      m.addLayer({
        id: "route-dashed",
        type: "line",
        source: "route",
        filter: ["==", ["get", "dashed"], 1],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": ["get", "color"], "line-width": ["get", "width"], "line-dasharray": [2, 1.6] },
      });
      ready.current = true;
      draw(m, latest.current.stops, latest.current.modes);
    });
    map.current = m;
    const ro = new ResizeObserver(() => m.resize());
    if (el.current) ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
      ready.current = false;
    };
  }, []);

  // redraw only when the route really changes (props are rebuilt on every parent render)
  const signature = JSON.stringify([stops.map((s) => [s.name, s.lat, s.lng, s.days]), modes]);
  useEffect(() => {
    if (map.current && ready.current) draw(map.current, latest.current.stops, latest.current.modes);
  }, [signature]);

  function draw(m: maplibregl.Map, list: RouteStop[], kinds: (LegKind | null)[]) {
    markers.current.forEach((mk) => mk.remove());
    markers.current = [];
    (m.getSource("route") as maplibregl.GeoJSONSource | undefined)?.setData(legFeatures(list, kinds));
    if (!list.length) return;
    const bounds = new maplibregl.LngLatBounds();
    list.forEach((s, i) => {
      const dot = document.createElement("div");
      dot.textContent = String(i + 1);
      dot.title = `${i + 1}. ${s.name} · ${s.days} day${s.days > 1 ? "s" : ""}`;
      dot.style.cssText =
        "width:26px;height:26px;display:grid;place-items:center;border-radius:999px;background:#0b3a7e;color:white;" +
        "font:700 13px system-ui;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,.3);cursor:pointer";
      markers.current.push(
        new maplibregl.Marker({ element: dot })
          .setLngLat([s.lng, s.lat])
          .setPopup(new maplibregl.Popup({ offset: 16 }).setText(`${i + 1}. ${s.flag} ${s.name} · ${s.days}d`))
          .addTo(m),
      );
      bounds.extend([s.lng, s.lat]);
    });
    m.fitBounds(bounds, { padding: 50, maxZoom: 9, duration: 500 });
  }

  const used = LEG_LEGEND.filter((l) => modes.some((m) => m === l.kind || (l.kind === "train" && m === "highspeed")));
  return (
    <div ref={fs.ref} className={fs.active ? "relative h-full bg-bg p-2" : "relative h-[360px] sm:h-[480px]"}>
      <div ref={el} className="h-full w-full overflow-hidden rounded-2xl border border-line" />
      {fs.supported && (
        <button className="btn-ghost absolute bottom-2 right-2 px-3 py-1.5 text-xs shadow-md" onClick={fs.toggle} title={fs.active ? "Exit full screen (Esc)" : "Full screen"}>
          {fs.active ? "✕ Exit" : "⛶"}
        </button>
      )}
      {used.length > 0 && (
        <div className="absolute bottom-2 left-2 flex flex-wrap gap-2 rounded-xl bg-surface/90 px-2.5 py-1.5 text-[11px] font-medium shadow-sm">
          {used.map((l) => (
            <span key={l.kind} className="flex items-center gap-1">
              <i className="inline-block h-1 w-4 rounded" style={{ background: legStyle(l.kind).color }} />
              {l.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
