"use client";
import { useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import clsx from "clsx";
import type { IdeaPlace, TripStopRow } from "@/lib/schemas";
import { stopStartDays } from "@/lib/itinerary";

export const IDEA_PREFIX = "idea:";
export const ideaDragId = (stopId: string, placeId: string) => `${IDEA_PREFIX}${stopId}:${placeId}`;
export function parseIdeaDragId(id: string) {
  if (!id.startsWith(IDEA_PREFIX)) return null;
  const [stopId, ...rest] = id.slice(IDEA_PREFIX.length).split(":");
  return { stopId, placeId: rest.join(":") };
}

/** Places the generator found but didn't use. Drag one into a day, or use "+ Add". */
export function IdeasTray({ stops, onAdd }: {
  stops: TripStopRow[];
  onAdd: (idea: IdeaPlace, stop: TripStopRow, day: number) => void;
}) {
  const placed = stopStartDays(stops).filter((s) => (s.stop.ideas ?? []).length > 0);
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState(placed[0]?.stop.id ?? "");
  if (!placed.length) return null;
  const current = placed.find((p) => p.stop.id === tab) ?? placed[0];

  return (
    <section className="card mt-2 p-4">
      <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="font-display text-lg font-semibold">💡 More ideas</span>
        <span className="text-sm text-muted">{open ? "Hide" : "Show"} · drag one into any day</span>
      </button>
      {open && (
        <>
          {placed.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {placed.map((p) => (
                <button
                  key={p.stop.id}
                  onClick={() => setTab(p.stop.id)}
                  className={clsx("rounded-full px-3 py-1 text-sm font-medium", current.stop.id === p.stop.id ? "bg-ink text-bg" : "bg-surface-2 text-muted")}
                >
                  {p.stop.flag} {p.stop.place_name} <span className="opacity-60">{(p.stop.ideas ?? []).length}</span>
                </button>
              ))}
            </div>
          )}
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
        </>
      )}
    </section>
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
