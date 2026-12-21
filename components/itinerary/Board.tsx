"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import clsx from "clsx";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { BookingRow, IdeaPlace, ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { costTotal, totalLabel } from "@/lib/prices";
import { DAY_COLORS, PACE_META, bookingsForDay, dayKey, dayPace, formatDay, groupByDay, lightenSuggestion, moveItem, stopForDay, stopStartDays, themeForDay } from "@/lib/itinerary";
import { CardBody, SortableCard, type CardActions } from "./ItineraryCard";
import { BookingChip } from "./BookingChip";
import { IdeaPreview, IdeasTray, TourPreview, parseIdeaDragId, parseTourDragId } from "./IdeasTray";
import type { Experience } from "@/lib/viator";
import { travelHint } from "@/lib/travel";

export type DayActions = {
  /** Only for multi-stop trips (each day belongs to a stop). */
  onRegenerate?: (day: number) => void;
  onLighten: (day: number) => void;
  onAddFood?: (day: number) => void;
  busyDay: number | null;
};

export function Board({
  trip,
  stops = [],
  items,
  bookings,
  busyIds,
  setItems,
  persistOrder,
  actions,
  onAddCustom,
  dayActions,
  onAddIdea,
  onAddTour,
  pace = "balanced",
}: {
  /** Drop/add a bookable tour from the tray into a day at a position. */
  onAddTour: (exp: Experience, stop: TripStopRow, day: number, index: number) => void;
  /** The traveller's preferred pace from the quiz (drives the pace meter). */
  pace?: "slow" | "balanced" | "packed";
  trip: TripRow;
  stops?: TripStopRow[];
  items: ItineraryItemRow[];
  bookings: BookingRow[];
  busyIds: Set<string>;
  setItems: (fn: (prev: ItineraryItemRow[]) => ItineraryItemRow[]) => void;
  /** `before` = the board before this drag, for Undo. */
  persistOrder: (changed: ItineraryItemRow[], before: ItineraryItemRow[]) => void;
  actions: CardActions;
  onAddCustom: (dayIndex: number, title: string) => void;
  dayActions: DayActions;
  /** Drop/add an idea from the tray into a day at a position. */
  onAddIdea: (idea: IdeaPlace, stop: TripStopRow, day: number, index: number) => void;
}) {
  const sensors = useSensors(
    // Mouse: drag starts after moving 6px (so clicks still work).
    // Touch: press-and-hold 200ms (so swiping still scrolls the board).
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTour, setActiveTour] = useState<Experience | null>(null);
  const [activeIdea, setActiveIdea] = useState<IdeaPlace | null>(null);
  const snapshot = useRef<ItineraryItemRow[]>([]);
  const grouped = groupByDay(items, trip.days);
  const active = activeId ? items.find((i) => i.id === activeId) : null;

  function locate(id: string, list: ItineraryItemRow[]): { day: number; index: number } | null {
    if (id.startsWith("day-")) {
      const day = Number(id.slice(4));
      return { day, index: groupByDay(list, trip.days)[day].length };
    }
    const g = groupByDay(list, trip.days);
    for (let d = 0; d < g.length; d++) {
      const idx = g[d].findIndex((i) => i.id === id);
      if (idx >= 0) return { day: d, index: idx };
    }
    return null;
  }

  function onDragStart(e: DragStartEvent) {
    const id = String(e.active.id);
    if (parseIdeaDragId(id)) {
      setActiveIdea((e.active.data.current?.idea as IdeaPlace) ?? null);
      return;
    }
    if (parseTourDragId(id)) {
      setActiveTour((e.active.data.current?.exp as Experience) ?? null);
      return;
    }
    snapshot.current = items;
    setActiveId(id);
  }

  function onDragOver(e: DragOverEvent) {
    if (!e.over || parseIdeaDragId(String(e.active.id)) || parseTourDragId(String(e.active.id))) return;
    const activeIdStr = String(e.active.id);
    const overId = String(e.over.id);
    setItems((prev) => {
      const from = locate(activeIdStr, prev);
      const to = locate(overId, prev);
      if (!from || !to || from.day === to.day) return prev;
      return moveItem(prev, trip.days, activeIdStr, to.day, to.index).items;
    });
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const activeIdStr = String(e.active.id);
    const tourRef = parseTourDragId(activeIdStr);
    if (tourRef) {
      setActiveTour(null);
      const exp = e.active.data.current?.exp as Experience | undefined;
      const stop = stops.find((s) => s.id === tourRef.stopId);
      const to = e.over ? locate(String(e.over.id), items) : null;
      if (exp && stop && to) onAddTour(exp, stop, to.day, to.index);
      return;
    }
    const ideaRef = parseIdeaDragId(activeIdStr);
    if (ideaRef) {
      setActiveIdea(null);
      const idea = e.active.data.current?.idea as IdeaPlace | undefined;
      const stop = stops.find((s) => s.id === ideaRef.stopId);
      const to = e.over ? locate(String(e.over.id), items) : null;
      if (idea && stop && to) onAddIdea(idea, stop, to.day, to.index);
      return;
    }
    let finalItems = items;
    if (e.over) {
      const to = locate(String(e.over.id), items);
      const from = locate(activeIdStr, items);
      if (to && from && (to.day !== from.day || to.index !== from.index)) {
        finalItems = moveItem(items, trip.days, activeIdStr, to.day, to.index).items;
        setItems(() => finalItems);
      }
    }
    const before = new Map(snapshot.current.map((i) => [i.id, i]));
    const changed = finalItems.filter((i) => {
      const b = before.get(i.id);
      return b && (b.day_index !== i.day_index || b.sort_order !== i.sort_order);
    });
    if (changed.length) persistOrder(changed, snapshot.current);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setActiveIdea(null);
        setActiveTour(null);
        if (snapshot.current.length) setItems(() => snapshot.current);
      }}
    >
      <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
        {grouped.map((dayItems, d) => (
          <DayColumn
            key={d}
            dayIndex={d}
            stop={stopInfo(stops, d)}
            stops={stops}
            trip={trip}
            items={dayItems}
            bookings={bookings}
            busyIds={busyIds}
            actions={actions}
            onAddCustom={onAddCustom}
            dayActions={dayActions}
            pace={dayPace(dayItems, pace)}
            lighten={dayPace(dayItems, pace).level === "packed" ? lightenSuggestion(d, grouped, sameStopDays(stops, d, trip.days), pace) : null}
          />
        ))}
      </div>
      <IdeasTray
        stops={stops}
        currency={trip.currency}
        onAdd={(idea, stop, day) => onAddIdea(idea, stop, day, Number.MAX_SAFE_INTEGER)}
        onAddTour={(exp, stop, day) => onAddTour(exp, stop, day, Number.MAX_SAFE_INTEGER)}
      />
      <DragOverlay>
        {active && <CardBody item={active} currency={trip.currency} budget={trip.budget} color={stopInfo(stops, active.day_index)?.color ?? DAY_COLORS[active.day_index % DAY_COLORS.length]} overlay />}
        {activeIdea && <IdeaPreview idea={activeIdea} />}
        {activeTour && <TourPreview exp={activeTour} />}
      </DragOverlay>
    </DndContext>
  );
}

/** Stop label + colour for a day; the first day of each stop gets a "start" marker. */
export function stopInfo(stops: TripStopRow[], day: number) {
  const placed = stopForDay(stops, day);
  if (!placed) return null;
  const index = stopStartDays(stops).findIndex((s) => s.stop.id === placed.stop.id);
  return {
    label: `${placed.stop.flag ?? "📍"} ${placed.stop.place_name}`,
    dayOfStop: day - placed.start + 1,
    stopDays: placed.stop.days,
    first: day === placed.start,
    color: DAY_COLORS[index % DAY_COLORS.length],
  };
}

/** Days that belong to the same stop as `day` (all days when the trip has no stops). */
function sameStopDays(stops: TripStopRow[], day: number, total: number) {
  const placed = stopForDay(stops, day);
  if (!placed) return Array.from({ length: total }, (_, i) => i);
  return Array.from({ length: placed.end - placed.start + 1 }, (_, i) => placed.start + i);
}

function DayColumn({ dayIndex, stop, stops, trip, items, bookings, busyIds, actions, onAddCustom, dayActions, pace, lighten }: {
  pace: ReturnType<typeof dayPace>;
  lighten: { item: ItineraryItemRow; to: number } | null;
  dayActions: DayActions;
  dayIndex: number;
  stop: ReturnType<typeof stopInfo>;
  stops: TripStopRow[];
  trip: TripRow;
  items: ItineraryItemRow[];
  bookings: BookingRow[];
  busyIds: Set<string>;
  actions: CardActions;
  onAddCustom: (dayIndex: number, title: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dayKey(dayIndex) });
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const color = stop?.color ?? DAY_COLORS[dayIndex % DAY_COLORS.length];
  const theme = themeForDay(trip, stops, dayIndex);
  const date = formatDay(trip.start_date, dayIndex);
  const dayBookings = bookingsForDay(bookings, trip.start_date, dayIndex);

  return (
    <section className="flex w-[85vw] max-w-[320px] shrink-0 snap-start flex-col overflow-hidden rounded-[20px] border border-line bg-white shadow-[0_1px_2px_rgba(14,34,64,0.06),0_6px_18px_rgba(14,34,64,0.06)] sm:w-[300px]">
      <header className="border-t-[5px] px-4 pb-3 pt-3" style={{ borderTopColor: color, background: `color-mix(in srgb, ${color} 8%, white)` }}>
        {stop && (
          <div
            className="mb-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{ background: "#fff", color, boxShadow: `inset 0 0 0 1.5px ${color}` }}
          >
            {stop.label} · day {stop.dayOfStop}/{stop.stopDays}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-xl font-semibold" style={{ color }}>Day {dayIndex + 1}</h3>
          <span className="flex items-center gap-1 text-xs text-muted">
            {date}
            <DayMenu day={dayIndex} actions={dayActions} hasStop={!!stop} empty={items.length === 0} />
          </span>
        </div>
        {dayActions.busyDay === dayIndex && <p className="mt-1 animate-pulse text-xs font-medium text-brand">🎲 Rebuilding this day…</p>}
        {theme && <p className="text-sm font-medium leading-snug">{theme.theme}</p>}
        <div className="mt-1 flex items-center justify-between text-xs text-muted">
          <span>{theme?.neighborhood && `📍 ${theme.neighborhood}`}</span>
          <span>{totalLabel(costTotal(items, trip.budget), trip.currency)}</span>
        </div>
        {items.length > 0 && (
          <div className="mt-2 flex items-center gap-2">
            <span
              className={clsx(
                "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                pace.level === "easy" ? "bg-leaf-tint text-sea" : pace.level === "balanced" ? "bg-sun-tint text-ink" : "bg-pin-tint text-pin-ink",
              )}
              title={`${pace.stops} stops · about ${pace.hours} h of activities & travel · ${pace.km} km between places`}
            >
              {PACE_META[pace.level].emoji} {PACE_META[pace.level].label} day
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white" aria-hidden>
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.min(100, (pace.score / 14) * 100)}%`, background: pace.level === "easy" ? "var(--leaf)" : pace.level === "balanced" ? "var(--sun)" : "var(--pin)" }}
              />
            </span>
          </div>
        )}
        {lighten && (
          <p className="mt-2 rounded-[12px] bg-white px-3 py-2 text-xs leading-snug">
            💡 A lot for one day. Move <b>{lighten.item.title}</b> to Day {lighten.to + 1}?{" "}
            <button onClick={() => actions.onMoveTo(lighten.item, lighten.to)} className="font-semibold text-brand underline underline-offset-2">
              Move it
            </button>
          </p>
        )}
        {dayBookings.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {dayBookings.map((b) => <BookingChip key={b.booking.id + b.kind} {...b} />)}
          </div>
        )}
      </header>

      <SortableContext id={dayKey(dayIndex)} items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className="min-h-[120px] flex-1 space-y-3 p-3 transition"
          style={isOver ? { background: `${color}14`, outline: `2px dashed ${color}` } : undefined}
        >
          {items.map((it, i) => {
            const hint = i > 0 && items[i - 1].category !== "transport" && it.category !== "transport" ? travelHint(items[i - 1], it) : null;
            return (
              <Fragment key={it.id}>
                {hint && (
                  <div className="relative z-10 flex items-center gap-2" title={`~${hint.km.toFixed(1)} km`}>
                    <span className="h-px flex-1 border-t border-dashed border-line" aria-hidden />
                    <span
                      className={clsx(
                        "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 text-[11px] shadow-sm ring-1",
                        hint.mode === "long" ? "font-semibold text-pin-ink ring-pin/30" : "font-medium text-muted ring-line",
                      )}
                    >
                      {hint.emoji} {hint.label}
                    </span>
                    <span className="h-px flex-1 border-t border-dashed border-line" aria-hidden />
                  </div>
                )}
                <SortableCard
                  item={it}
                  currency={trip.currency}
                  budget={trip.budget}
                  color={color}
                  busy={busyIds.has(it.id)}
                  actions={actions}
                  arrival={it.category === "transport" ? stops.find((st) => st.id === it.stop_id)?.arrival ?? null : undefined}
                />
              </Fragment>
            );
          })}
          {items.length === 0 && (
            <div className="rounded-[14px] border-2 border-dashed border-line p-6 text-center text-sm text-muted">Free day 😌<br />Drop something here</div>
          )}
        </div>
      </SortableContext>

      {adding ? (
        <form
          className="flex gap-2 px-3 pb-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) onAddCustom(dayIndex, title.trim());
            setTitle("");
            setAdding(false);
          }}
        >
          <input autoFocus className="input py-2 text-sm" placeholder="e.g. Dinner with Ana" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button className="btn-primary px-3">Add</button>
        </form>
      ) : (
        <button onClick={() => setAdding(true)} className="w-full border-t border-line py-2.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-brand">+ Add your own</button>
      )}
    </section>
  );
}

function DayMenu({ day, actions, hasStop, empty }: { day: number; actions: DayActions; hasStop: boolean; empty: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const item = (label: string, onClick: () => void, disabled = false) => (
    <button
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        setOpen(false);
        onClick();
      }}
      className="block w-full px-3 py-1.5 text-left text-sm text-ink hover:bg-surface-2 disabled:opacity-40"
    >
      {label}
    </button>
  );
  return (
    <div ref={ref} className="relative">
      <button
        className="rounded-md px-1.5 text-base leading-none text-muted hover:bg-surface-2 hover:text-ink"
        aria-label={`Day ${day + 1} options`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        disabled={actions.busyDay !== null}
      >
        ⋯
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-6 z-30 w-56 rounded-xl border border-line bg-surface py-1 shadow-lg">
          {hasStop && actions.onRegenerate && item("🎲 Regenerate this day", () => actions.onRegenerate!(day))}
          {item("😌 Make it lighter", () => actions.onLighten(day), empty)}
          {hasStop && actions.onAddFood && item("🍽️ Add a food stop nearby", () => actions.onAddFood!(day))}
          <p className="px-3 pb-1 pt-1.5 text-[11px] text-muted">🔒 Locked cards are always kept.</p>
        </div>
      )}
    </div>
  );
}
