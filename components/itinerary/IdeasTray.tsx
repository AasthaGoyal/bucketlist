"use client";
import { useEffect, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import clsx from "clsx";
import type { IdeaPlace, TripStopRow } from "@/lib/schemas";
import type { Experience } from "@/lib/viator";
import { fmtDuration, stopStartDays } from "@/lib/itinerary";
import { ExperienceCard } from "./ExperienceCard";

export const TOUR_PREFIX = "exp:";
export const tourDragId = (stopId: string, code: string) => `${TOUR_PREFIX}${stopId}:${code}`;
export function parseTourDragId(id: string) {
  if (!id.startsWith(TOUR_PREFIX)) return null;
  const [stopId, ...rest] = id.slice(TOUR_PREFIX.length).split(":");
  return { stopId, code: rest.join(":") };
}

type ToursState = { stopId: string; list: Experience[]; disclosure: string } | null;

export const IDEA_PREFIX = "idea:";
export const ideaDragId = (stopId: string, placeId: string) => `${IDEA_PREFIX}${stopId}:${placeId}`;
export function parseIdeaDragId(id: string) {
  if (!id.startsWith(IDEA_PREFIX)) return null;
  const [stopId, ...rest] = id.slice(IDEA_PREFIX.length).split(":");
  return { stopId, placeId: rest.join(":") };
}

/** 💡 Places the generator found but didn't use, and 🎟️ bookable tours (Viator). Drag one into a day, or use "+ Add". */
export function IdeasTray({ stops, currency, onAdd, onAddTour }: {
  stops: TripStopRow[];
  currency: string;
  onAdd: (idea: IdeaPlace, stop: TripStopRow, day: number) => void;
  onAddTour: (exp: Experience, stop: TripStopRow, day: number) => void;
}) {
  const all = stopStartDays(stops);
  const withIdeas = all.filter((s) => (s.stop.ideas ?? []).length > 0);
  const [open, setOpen] = useState(true);
  const [mode, setMode] = useState<"ideas" | "tours">(withIdeas.length ? "ideas" : "tours");
  const [tab, setTab] = useState(all[0]?.stop.id ?? "");
  const [tours, setTours] = useState<ToursState>(null);
  const [loading, setLoading] = useState(false);
  const [hasTours, setHasTours] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/experiences?probe=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.enabled === false) {
          setHasTours(false);
          setMode("ideas");
        }
      })
      .catch(() => {});
  }, []);

  const list = mode === "ideas" ? withIdeas : all;
  const current = list.find((p) => p.stop.id === tab) ?? list[0];

  useEffect(() => {
    if (mode !== "tours" || !current || tours?.stopId === current.stop.id) return;
    const st = current.stop;
    setLoading(true);
    const q = new URLSearchParams({ name: st.place_name, currency, limit: "10" });
    if (st.lat != null && st.lng != null) {
      q.set("lat", String(st.lat));
      q.set("lng", String(st.lng));
    }
    let alive = true;
    fetch(`/api/experiences?${q}`)
      .then((r) => (r.ok ? r.json() : { experiences: [] }))
      .then((j) => {
        if (!alive) return;
        setTours({ stopId: st.id, list: j.experiences ?? [], disclosure: j.disclosure ?? "" });
        if (j.enabled === false) {
          setHasTours(false);
          setMode("ideas");
        } else if ((j.experiences ?? []).length) setHasTours(true);
      })
      .catch(() => alive && setTours({ stopId: st.id, list: [], disclosure: "" }))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [mode, current, currency, tours?.stopId]);

  if (!all.length) return null;
  if (!withIdeas.length && hasTours === false) return null;
  const showTours = hasTours !== false;

  return (
    <section className="card mt-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-full border border-line bg-white p-1 text-sm" role="tablist" aria-label="Ideas or bookable tours">
          {withIdeas.length > 0 && (
            <button role="tab" aria-selected={mode === "ideas"} onClick={() => setMode("ideas")} className={clsx("rounded-full px-3 py-1 font-semibold", mode === "ideas" ? "bg-brand text-on-brand" : "text-muted hover:text-brand")}>
              💡 More places
            </button>
          )}
          {showTours && <button role="tab" aria-selected={mode === "tours"} onClick={() => setMode("tours")} className={clsx("rounded-full px-3 py-1 font-semibold", mode === "tours" ? "bg-brand text-on-brand" : "text-muted hover:text-brand")}>
            🎟️ Tours &amp; tickets
          </button>}
        </div>
        <button className="text-sm text-muted hover:text-brand" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Hide" : "Show"} · drag one into any day
        </button>
      </div>
      {open && current && (
        <>
          {list.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {list.map((p) => (
                <button
                  key={p.stop.id}
                  onClick={() => setTab(p.stop.id)}
                  className={clsx("rounded-full px-3 py-1 text-sm font-medium", current.stop.id === p.stop.id ? "bg-ink text-bg" : "bg-surface-2 text-muted")}
                >
                  {p.stop.flag} {p.stop.place_name}
                  {mode === "ideas" && <span className="opacity-60"> {(p.stop.ideas ?? []).length}</span>}
                </button>
              ))}
            </div>
          )}
          {mode === "ideas" ? (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
              {(current.stop.ideas ?? []).map((idea) => (
                <IdeaChip
                  key={idea.place_id}
                  idea={idea}
                  stopId={current.stop.id}
                  days={Array.from({ length: current.stop.days }, (_, i) => current.start + i)}
                  onAdd={(day) => onAdd(idea, current.stop, day)}
                />
              ))}
            </div>
          ) : loading && tours?.stopId !== current.stop.id ? (
            <div className="mt-3 flex gap-3 overflow-hidden pb-2" aria-label="Loading tours">
              {[0, 1, 2, 3].map((k) => <div key={k} className="h-60 w-56 shrink-0 animate-pulse rounded-[16px] bg-surface-2" />)}
            </div>
          ) : tours?.list.length ? (
            <>
              <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
                {tours.list.map((exp) => (
                  <TourChip
                    key={exp.code}
                    exp={exp}
                    stopId={current.stop.id}
                    days={Array.from({ length: current.stop.days }, (_, i) => current.start + i)}
                    onAdd={(day) => onAddTour(exp, current.stop, day)}
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-muted">Tours, prices and reviews from Viator (a Tripadvisor company). {tours.disclosure}</p>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted">No bookable tours found for {current.stop.place_name} right now.</p>
          )}
        </>
      )}
    </section>
  );
}

function TourChip({ exp, stopId, days, onAdd }: { exp: Experience; stopId: string; days: number[]; onAdd: (day: number) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: tourDragId(stopId, exp.code), data: { exp } });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={clsx("w-56 shrink-0 cursor-grab touch-manipulation select-none active:cursor-grabbing", isDragging && "opacity-30")}>
      <ExperienceCard exp={exp} className="h-full">
        <DaySelect label={exp.title} days={days} onAdd={onAdd} />
      </ExperienceCard>
    </div>
  );
}

function DaySelect({ label, days, onAdd }: { label: string; days: number[]; onAdd: (day: number) => void }) {
  return (
    <select
      aria-label={`Add ${label} to a day`}
      className="mt-1 w-full rounded-lg border border-line bg-surface px-2 py-1 text-xs"
      value=""
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onChange={(e) => e.target.value && onAdd(Number(e.target.value))}
    >
      <option value="">+ Add to day…</option>
      {days.map((d) => <option key={d} value={d}>Day {d + 1}</option>)}
    </select>
  );
}

export function TourPreview({ exp }: { exp: Experience }) {
  return (
    <div className="w-60 rotate-2 rounded-xl border border-brand/40 bg-surface p-3 shadow-xl">
      <div className="flex items-center gap-2">
        <span className="text-2xl">🎟️</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{exp.title}</p>
          <p className="text-xs text-muted">⭐ {exp.rating.toFixed(1)} · drop on a day</p>
        </div>
      </div>
    </div>
  );
}

function IdeaChip({ idea, stopId, days, onAdd }: { idea: IdeaPlace; stopId: string; days: number[]; onAdd: (day: number) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: ideaDragId(stopId, idea.place_id), data: { idea } });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={clsx(
        "w-52 shrink-0 cursor-grab touch-manipulation select-none rounded-xl border border-dashed border-line bg-surface-2/60 p-2.5 active:cursor-grabbing",
        isDragging && "opacity-30",
      )}
    >
      <div className="flex items-start gap-2">
        <span className="text-2xl leading-none">{idea.emoji}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{idea.name}</p>
          <p className="text-xs text-muted">⭐ {idea.rating.toFixed(1)} · {idea.category}</p>
          {idea.day_trip_min != null && (
            <p className="mt-0.5 text-xs font-semibold text-brand" data-day-trip>
              🚆 Day trip · ~{fmtDuration(idea.day_trip_min)} each way
            </p>
          )}
        </div>
      </div>
      <select
        aria-label={`Add ${idea.name} to a day`}
        className="mt-2 w-full rounded-lg border border-line bg-surface px-2 py-1 text-xs"
        value=""
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        onChange={(e) => e.target.value && onAdd(Number(e.target.value))}
      >
        <option value="">+ Add to day…</option>
        {days.map((d) => <option key={d} value={d}>Day {d + 1}</option>)}
      </select>
    </div>
  );
}

export function IdeaPreview({ idea }: { idea: IdeaPlace }) {
  return (
    <div className="w-60 rotate-2 rounded-xl border border-brand/40 bg-surface p-3 shadow-xl">
      <div className="flex items-center gap-2">
        <span className="text-2xl">{idea.emoji}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{idea.name}</p>
          <p className="text-xs text-muted">⭐ {idea.rating.toFixed(1)} · drop on a day</p>
        </div>
      </div>
    </div>
  );
}
