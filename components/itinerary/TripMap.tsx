"use client";
import { useEffect, useRef } from "react";
import { costLabel, itemCost } from "@/lib/prices";
import { maplibregl } from "@/lib/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import type { ItineraryItemRow, TripStopRow } from "@/lib/schemas";
import { DAY_COLORS, SLOT_META, fmtDuration, stopStartDays } from "@/lib/itinerary";
import { dayRoute, legFeatures, legStyle } from "@/lib/map";

// Free, keyless vector tiles (OpenFreeMap).
const STYLE = "https://tiles.openfreemap.org/styles/liberty";
/** Keep pins clear of the floating controls (chips on top, legend & buttons at the bottom). */
const FIT_PADDING = { top: 70, bottom: 80, left: 50, right: 50 };

export type Hotel = { name: string; lat: number; lng: number };

const esc = (s: string | null | undefined) =>
  (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * At-a-glance map.
 * - day === null & several stops → whole trip: numbered stops joined by journey lines (train / scenic / ferry / flight).
 * - day === null & one stop → every place, coloured by day.
 * - day = n → that day's places numbered in visiting order, joined by a line, with walk/transit times.
 */
export function TripMap({ items, stops = [], day, currency, budget, hotel, hoveredId, onSelectDay, onPickItem }: {
  items: ItineraryItemRow[];
  stops?: TripStopRow[];
  day: number | null;
  currency: string;
  budget?: number | null;
  hotel?: Hotel | null;
  hoveredId?: string | null;
  onSelectDay?: (day: number | null) => void;
  onPickItem?: (item: ItineraryItemRow) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const ready = useRef(false);
  const markers = useRef<maplibregl.Marker[]>([]);
  const markerEls = useRef(new Map<string, HTMLElement>());
  const latest = useRef({ items, stops, day, hotel, currency, budget });
  latest.current = { items, stops, day, hotel, currency, budget };
  const handlers = useRef({ onSelectDay, onPickItem });
  handlers.current = { onSelectDay, onPickItem };
  // last fitted view, so the map can re-fit after its box changes size
  const lastFit = useRef<{ bounds: maplibregl.LngLatBounds; maxZoom: number } | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = new maplibregl.Map({ container: el.current, style: STYLE, center: [0, 20], zoom: 1.5, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => {
      m.addSource("legs", { type: "geojson", data: emptyFc() });
      m.addLayer({ id: "legs-solid", type: "line", source: "legs", filter: ["==", ["get", "dashed"], 0], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": ["get", "width"] } });
      m.addLayer({ id: "legs-dashed", type: "line", source: "legs", filter: ["==", ["get", "dashed"], 1], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": ["get", "width"], "line-dasharray": [2, 1.6] } });
      m.addSource("day", { type: "geojson", data: emptyFc() });
      // a white casing under a solid coloured line reads clearly on any map background
      m.addLayer({ id: "day-casing", type: "line", source: "day", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.9 } });
      m.addLayer({ id: "day-line", type: "line", source: "day", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 3.5 } });
      ready.current = true;
      draw();
    });
    map.current = m;

    // Keep the map sharp and framed when its container resizes (window, full screen, phone rotation).
    let t: ReturnType<typeof setTimeout> | null = null;
    const ro = new ResizeObserver(() => {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        m.resize();
        const f = lastFit.current;
        if (f) m.fitBounds(f.bounds, { padding: FIT_PADDING, maxZoom: f.maxZoom, duration: 0 });
      }, 120);
    });
    ro.observe(el.current);

    return () => {
      ro.disconnect();
      if (t) clearTimeout(t);
      m.remove();
      map.current = null;
      ready.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // redraw only when the data really changes
  const signature = JSON.stringify([
    day,
    items.map((i) => [i.id, i.day_index, i.sort_order, i.lat, i.lng]),
    stops.map((s) => [s.id, s.position, s.days, s.lat, s.lng, s.arrival?.option.id]),
    hotel?.lat,
  ]);
  useEffect(() => {
    if (ready.current) draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // hover highlight from the list
  useEffect(() => {
    markerEls.current.forEach((node, id) => {
      node.style.transform = id === hoveredId ? "scale(1.35)" : "";
      node.style.zIndex = id === hoveredId ? "10" : "";
    });
  }, [hoveredId]);

  function draw() {
    const m = map.current;
    if (!m) return;
    const { items, stops, day, hotel, currency } = latest.current;
    markers.current.forEach((mk) => mk.remove());
    markers.current = [];
    markerEls.current.clear();
    const bounds = new maplibregl.LngLatBounds();
    const placed = stopStartDays(stops);
    const legsSrc = m.getSource("legs") as maplibregl.GeoJSONSource | undefined;
    const daySrc = m.getSource("day") as maplibregl.GeoJSONSource | undefined;
    legsSrc?.setData(emptyFc());
    daySrc?.setData(emptyFc());

    const located = (xs: ItineraryItemRow[]) => xs.filter((i) => i.lat != null && i.lng != null && i.category !== "transport");

    if (day === null && placed.length > 1) {
      // ── whole trip ──
      const pts = placed.filter((p) => p.stop.lat != null && p.stop.lng != null);
      const kinds = pts.slice(1).map((p) => p.stop.arrival?.option.kind ?? null);
      legsSrc?.setData(legFeatures(pts.map((p) => ({ lat: p.stop.lat!, lng: p.stop.lng! })), kinds));
      pts.forEach((p, i) => {
        const color = DAY_COLORS[i % DAY_COLORS.length];
        const node = pin(`${i + 1}`, color, 30, p.stop.flag ?? "");
        node.title = `${i + 1}. ${p.stop.place_name} · ${p.stop.days} day${p.stop.days > 1 ? "s" : ""} (click to see its days)`;
        node.onclick = () => handlers.current.onSelectDay?.(p.start);
        markers.current.push(new maplibregl.Marker({ element: node }).setLngLat([p.stop.lng!, p.stop.lat!]).addTo(m));
        bounds.extend([p.stop.lng!, p.stop.lat!]);
        // journey label at the midpoint
        const prev = pts[i - 1];
        const o = p.stop.arrival?.option;
        if (prev && o) {
          const label = document.createElement("div");
          label.textContent = `${o.emoji} ${fmtDuration(o.durationMin)}${o.kind === "scenic" ? " 🌄" : ""}`;
          label.style.cssText = `font:600 11px system-ui;padding:2px 7px;border-radius:999px;background:white;color:${legStyle(o.kind).color};box-shadow:0 1px 4px rgba(0,0,0,.25);white-space:nowrap`;
          label.title = o.title;
          markers.current.push(
            new maplibregl.Marker({ element: label }).setLngLat([(prev.stop.lng! + p.stop.lng!) / 2, (prev.stop.lat! + p.stop.lat!) / 2]).addTo(m),
          );
        }
      });
    } else if (day === null) {
      // ── single-destination trip: every day as its own coloured route, emoji pins badged with the day ──
      const days = [...new Set(items.map((i) => i.day_index))].sort((a, b) => a - b);
      const features: GeoJSON.Feature[] = [];
      for (const d of days) {
        const color = DAY_COLORS[d % DAY_COLORS.length];
        const route = dayRoute(located(items.filter((i) => i.day_index === d).sort((a, b) => a.sort_order - b.sort_order)));
        if (route.length > 1) features.push({ type: "Feature", properties: { color }, geometry: { type: "LineString", coordinates: route.map((r) => [r.item.lng!, r.item.lat!]) } });
        for (const r of route) {
          addItemPin(m, r.item, r.item.emoji, color, currency, `D${d + 1}`);
          bounds.extend([r.item.lng!, r.item.lat!]);
        }
      }
      daySrc?.setData({ type: "FeatureCollection", features });
    } else {
      // ── one day, in visiting order ──
      const owner = placed.find((p) => day >= p.start && day <= p.end);
      const color = owner ? DAY_COLORS[placed.indexOf(owner) % DAY_COLORS.length] : DAY_COLORS[day % DAY_COLORS.length];
      const dayItems = items.filter((i) => i.day_index === day).sort((a, b) => a.sort_order - b.sort_order);
      const route = dayRoute(located(dayItems));
      const line = [...(hotel ? [[hotel.lng, hotel.lat]] : []), ...route.map((r) => [r.item.lng!, r.item.lat!])];
      daySrc?.setData({
        type: "FeatureCollection",
        features: line.length > 1 ? [{ type: "Feature", properties: { color }, geometry: { type: "LineString", coordinates: line } }] : [],
      });
      route.forEach((r, k) => {
        addItemPin(m, r.item, r.item.emoji, color, currency, String(r.n));
        bounds.extend([r.item.lng!, r.item.lat!]);
        if (r.hintFromPrev) {
          const prev = route[k - 1].item;
          const label = document.createElement("div");
          label.textContent = `${r.hintFromPrev.emoji} ${r.hintFromPrev.minutes} min`;
          label.style.cssText = `font:600 10px system-ui;padding:1px 6px;border-radius:999px;background:#fff;color:${color};border:1.5px solid ${color};box-shadow:0 1px 3px rgba(0,0,0,.15);white-space:nowrap;pointer-events:none`;
          markers.current.push(new maplibregl.Marker({ element: label }).setLngLat([(prev.lng! + r.item.lng!) / 2, (prev.lat! + r.item.lat!) / 2]).addTo(m));
        }
      });
    }

    if (hotel) {
      const node = pin("🏨", "#0b3a7e", 30);
      node.title = hotel.name;
      markers.current.push(
        new maplibregl.Marker({ element: node }).setLngLat([hotel.lng, hotel.lat]).setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(`<b>🏨 ${esc(hotel.name)}</b>`)).addTo(m),
      );
      if (day !== null) bounds.extend([hotel.lng, hotel.lat]);
    }

    if (!bounds.isEmpty()) {
      const maxZoom = day === null ? 8 : 15.5;
      lastFit.current = { bounds, maxZoom };
      m.fitBounds(bounds, { padding: FIT_PADDING, maxZoom, duration: 600 });
    }
  }

  function addItemPin(m: maplibregl.Map, it: ItineraryItemRow, emoji: string, color: string, currency: string, badge?: string) {
    const node = emojiPin(emoji, color, badge);
    node.onclick = () => handlers.current.onPickItem?.(it);
    markerEls.current.set(it.id, node);
    const slot = SLOT_META[it.time_slot];
    const gmaps = it.place_id
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(it.title)}&query_place_id=${encodeURIComponent(it.place_id)}`
      : `https://www.google.com/maps/search/?api=1&query=${it.lat},${it.lng}`;
    const meta = [
      `${slot.emoji} ${slot.label}`,
      it.rating != null ? `⭐ ${Number(it.rating).toFixed(1)}` : null,
      it.duration_min ? `⏱ ${fmtDuration(it.duration_min)}` : null,
      `💰 ${costLabel(itemCost(it, latest.current.budget), currency)}`,
    ].filter(Boolean).join(" · ");
    const html =
      `<div style="font:13px system-ui;max-width:240px">` +
      `<div style="font-weight:700;font-size:14px">${esc(it.emoji)} ${esc(it.title)}</div>` +
      `<div style="color:#4f5f75;margin-top:2px">${esc(meta)}</div>` +
      (it.why_for_you ? `<div style="margin-top:6px">${esc(it.why_for_you)}</div>` : "") +
      `<a href="${esc(gmaps)}" target="_blank" rel="noreferrer" style="display:inline-block;margin-top:6px;color:#0b3a7e;font-weight:600">Open in Google Maps ↗</a>` +
      `</div>`;
    markers.current.push(
      new maplibregl.Marker({ element: node }).setLngLat([it.lng!, it.lat!]).setPopup(new maplibregl.Popup({ offset: 18, maxWidth: "260px" }).setHTML(html)).addTo(m),
    );
  }

  return <div ref={el} className="h-full min-h-[300px] w-full overflow-hidden rounded-3xl border border-line" />;
}

function pin(text: string, color: string, size: number, badge?: string) {
  const node = document.createElement("div");
  node.style.cssText =
    `width:${size}px;height:${size}px;display:grid;place-items:center;border-radius:999px;background:${color};color:white;` +
    `font:700 ${size > 28 ? 14 : 12}px system-ui;border:2.5px solid white;box-shadow:0 2px 6px rgba(0,0,0,.3);cursor:pointer;transition:transform .15s;position:relative`;
  node.textContent = text;
  if (badge) {
    const b = document.createElement("span");
    b.textContent = badge;
    b.style.cssText = "position:absolute;top:-10px;right:-12px;font-size:16px;line-height:1";
    node.appendChild(b);
  }
  return node;
}

/** White round pin with the activity emoji, a ring in the day colour and a small number/day badge. */
function emojiPin(emoji: string, color: string, badge?: string) {
  const node = document.createElement("div");
  node.style.cssText =
    `width:36px;height:36px;display:grid;place-items:center;border-radius:999px;background:#fff;font-size:19px;line-height:1;` +
    `border:3px solid ${color};box-shadow:0 2px 8px rgba(11,58,126,.3);cursor:pointer;transition:transform .15s;position:relative`;
  node.textContent = emoji || "📍";
  if (badge) {
    const b = document.createElement("span");
    b.textContent = badge;
    b.style.cssText =
      `position:absolute;top:-8px;right:-10px;min-width:18px;height:18px;padding:0 4px;border-radius:999px;background:${color};color:#fff;` +
      `font:700 10px/18px system-ui;text-align:center;border:1.5px solid #fff`;
    node.appendChild(b);
  }
  return node;
}

function emptyFc(): GeoJSON.FeatureCollection {
  return { type: "FeatureCollection", features: [] };
}
