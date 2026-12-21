"use client";
import { outHrefForUrl } from "@/lib/affiliates";
import { useEffect, useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import type { ItineraryItemRow, StopArrival } from "@/lib/schemas";
import { LOCALE, SLOT_META, checkedAgo, fmtDuration, fmtMoney } from "@/lib/itinerary";
import { costLabel, itemCost } from "@/lib/prices";

export type DayOption = { day: number; label: string };

export type CardActions = {
  onSwap: (item: ItineraryItemRow) => void;
  onLock: (item: ItineraryItemRow) => void;
  onDelete: (item: ItineraryItemRow) => void;
  onCycleSlot: (item: ItineraryItemRow) => void;
  onMoveTo: (item: ItineraryItemRow, day: number) => void;
  dayOptions: DayOption[];
  /** Switch a journey card to another option (scenic / fastest / …). */
  onChangeJourney?: (item: ItineraryItemRow, optionId: string) => void;
  onRebuildDay?: (day: number) => void;
};

/** Stop dnd-kit from treating clicks on inner controls as the start of a drag. */
const noDrag = {
  onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
  onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
  onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
  onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(),
};

export function SortableCard({ item, currency, budget, color, busy, actions, arrival }: {
  budget?: number | null;
  item: ItineraryItemRow;
  currency: string;
  color: string;
  busy: boolean;
  actions: CardActions;
  arrival?: StopArrival | null;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={clsx(isDragging && "opacity-30")}
    >
      <CardBody item={item} currency={currency} budget={budget} color={color} busy={busy} actions={actions} arrival={arrival} dragProps={{ ...attributes, ...listeners }} />
    </div>
  );
}

export function CardBody({ item, currency, budget, color, busy, actions, dragProps, overlay, arrival }: {
  budget?: number | null;
  item: ItineraryItemRow;
  currency: string;
  color: string;
  busy?: boolean;
  actions?: CardActions;
  dragProps?: Record<string, unknown>;
  overlay?: boolean;
  arrival?: StopArrival | null;
}) {
  if (item.category === "transport") {
    return <JourneyCard item={item} currency={currency} actions={actions} dragProps={dragProps} overlay={overlay} arrival={arrival} />;
  }
  const slot = SLOT_META[item.time_slot];
  const mapsUrl = item.place_id
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.title)}&query_place_id=${item.place_id}`
    : null;

  return (
    <div
      {...dragProps}
      aria-roledescription="Draggable card. Press space to pick up, arrow keys to move."
      className={clsx(
        "group relative touch-manipulation select-none rounded-2xl border border-line bg-surface p-3 shadow-sm transition",
        dragProps && "cursor-grab active:cursor-grabbing",
        overlay ? "rotate-2 cursor-grabbing shadow-xl ring-2 ring-brand/40" : "hover:shadow-md",
        busy && "animate-pulse",
      )}
      style={{ borderLeft: `4px solid ${color}` }}
    >
      {/* grip hint */}
      <span className="pointer-events-none absolute right-2 top-2 text-sm leading-none text-muted/60 group-hover:text-muted" aria-hidden>
        ⠿
      </span>
      <div className="flex items-start gap-3">
        <span className="text-3xl leading-none">{item.emoji}</span>
        <div className="min-w-0 flex-1 pr-3">
          <div className="flex items-center gap-1.5">
            <button
              {...noDrag}
              onClick={() => actions?.onCycleSlot(item)}
              className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted hover:text-ink"
              title="Change time of day"
            >
              {slot.emoji} {slot.label}
            </button>
            {item.locked && <span className="text-xs" title="Locked: kept when regenerating">🔒</span>}
          </div>
          <h4 className="mt-1 font-semibold leading-snug">
            {mapsUrl ? (
              <a {...noDrag} href={mapsUrl} target="_blank" rel="noreferrer" className="hover:underline">{item.title}</a>
            ) : (
              item.title
            )}
          </h4>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
            {item.rating != null && (
              <span>⭐ {Number(item.rating).toFixed(1)}{item.review_count ? ` (${item.review_count.toLocaleString(LOCALE)})` : ""}</span>
            )}
            <span>💰 {costLabel(itemCost(item, budget), currency)}</span>
            {!!item.duration_min && <span>⏱ {fmtDuration(item.duration_min)}</span>}
          </div>
          {item.why_for_you && <WhyLine text={item.why_for_you} />}
          {item.booking_url && (
            <a
              {...noDrag}
              href={outHrefForUrl("viator", item.booking_url, "/trips/itinerary")}
              target="_blank"
              rel="sponsored nofollow noopener"
              className="mt-2 inline-flex items-center gap-1 rounded-full bg-sun px-3 py-1 text-xs font-bold text-on-sun shadow-sm hover:brightness-105"
            >
              Book on Viator ↗
            </a>
          )}
          {item.place_id && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-leaf-tint px-2 py-0.5 text-[11px] font-semibold text-sea" title="Open, rated 4.0+ with 50+ reviews and reviewed in the last year when we checked">
              ✅ Checked {checkedAgo(item.created_at) ?? "live"}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="mt-2 flex justify-end gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <MoveMenu item={item} actions={actions} />
          <IconBtn title="Swap for something similar" onClick={() => actions.onSwap(item)} disabled={busy || item.locked}>🔄</IconBtn>
          <IconBtn title={item.locked ? "Unlock" : "Lock (keep when regenerating)"} onClick={() => actions.onLock(item)}>{item.locked ? "🔓" : "🔒"}</IconBtn>
          <IconBtn title="Remove" onClick={() => actions.onDelete(item)}>🗑️</IconBtn>
        </div>
      )}
    </div>
  );
}

function IconBtn(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...noDrag} {...props} className="rounded-lg px-2 py-1 text-sm hover:bg-surface-2 disabled:opacity-30" />;
}

/** "📅 Move to…" list of days: the no-drag way to move a card (phones, keyboards). */
function MoveMenu({ item, actions }: { item: ItineraryItemRow; actions: CardActions }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative" {...noDrag}>
      <IconBtn title="Move to another day" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>📅</IconBtn>
      {open && (
        <div role="menu" className="absolute bottom-9 right-0 z-30 max-h-64 w-56 overflow-auto rounded-xl border border-line bg-surface py-1 shadow-lg">
          <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Move to…</p>
          {actions.dayOptions.map((d) => (
            <button
              key={d.day}
              role="menuitem"
              disabled={d.day === item.day_index}
              onClick={() => {
                setOpen(false);
                actions.onMoveTo(item, d.day);
              }}
              className="block w-full px-3 py-1.5 text-left text-sm hover:bg-surface-2 disabled:text-muted disabled:opacity-60"
            >
              {d.label}
              {d.day === item.day_index && " (here)"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The journey into a stop (train / scenic train / ferry / flight), styled as a ticket. */
function JourneyCard({ item, currency, actions, dragProps, overlay, arrival }: {
  item: ItineraryItemRow;
  currency: string;
  actions?: CardActions;
  dragProps?: Record<string, unknown>;
  overlay?: boolean;
  arrival?: StopArrival | null;
}) {
  const [changing, setChanging] = useState(false);
  const [changed, setChanged] = useState(false);
  const o = arrival?.option;
  const scenic = o?.kind === "scenic";
  // options are stored in USD; convert using the rate implied by the chosen option's saved price
  const rate = o && o.cost && o.costUsd[0] + o.costUsd[1] > 0 ? o.cost / ((o.costUsd[0] + o.costUsd[1]) / 2) : null;
  const priceOf = (lo: number, hi: number) => (rate ? fmtMoney(Math.round(((lo + hi) / 2) * rate), currency) : null);

  return (
    <div
      {...dragProps}
      className={clsx(
        "group relative touch-manipulation select-none overflow-hidden rounded-2xl border-2 border-dashed p-3 shadow-sm transition",
        scenic ? "border-sea/50 bg-sea/5" : "border-sky/40 bg-sky/5",
        dragProps && "cursor-grab active:cursor-grabbing",
        overlay && "rotate-2 shadow-xl",
      )}
    >
      <span className="pointer-events-none absolute right-2 top-2 text-sm leading-none text-muted/60" aria-hidden>⠿</span>
      <div className="flex items-start gap-3">
        <span className="text-3xl leading-none">{item.emoji}</span>
        <div className="min-w-0 flex-1 pr-3">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide">
            <span className={scenic ? "text-sea" : "text-sky"}>{scenic ? "🌄 Scenic journey" : "Getting here"}</span>
            {o?.live && <span className="rounded-full bg-sky/15 px-1.5 py-0.5 normal-case text-sky">⏱ live times</span>}
          </div>
          <h4 className="mt-0.5 font-semibold leading-snug">{item.title}</h4>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
            {!!item.duration_min && <span>⏱ {fmtDuration(item.duration_min)}</span>}
            {o && <span>{o.changes === 0 ? "🔁 Direct" : o.changes ? `🔁 ${o.changes} change${o.changes > 1 ? "s" : ""}` : "🔁 Check connections"}</span>}
            {item.est_cost != null && <span>💰 ~{fmtMoney(Number(item.est_cost), currency)}</span>}
          </div>
          {item.why_for_you && <p className="mt-2 text-[13px] leading-snug text-ink/80">{item.why_for_you}</p>}
          {item.place_id && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-leaf-tint px-2 py-0.5 text-[11px] font-semibold text-sea" title="Open, rated 4.0+ with 50+ reviews and reviewed in the last year when we checked">
              ✅ Checked {checkedAgo(item.created_at) ?? "live"}
            </p>
          )}
          {o?.links?.length ? (
            <div className="mt-2 flex flex-wrap gap-3 text-xs font-medium">
              {o.links.map((l) => (
                <a key={l.url} {...noDrag} href={l.url} target="_blank" rel="noreferrer" className="text-brand underline">{l.label} ↗</a>
              ))}
            </div>
          ) : null}
          {changed && actions?.onRebuildDay && (
            <button {...noDrag} onClick={() => { setChanged(false); actions.onRebuildDay!(item.day_index); }} className="mt-2 rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
              🎲 Rebuild Day {item.day_index + 1} to fit the new journey
            </button>
          )}
        </div>
      </div>

      {actions && (
        <div className="mt-2 flex items-center justify-end gap-1">
          {arrival && arrival.options.length > 1 && actions.onChangeJourney && (
            <div className="relative mr-auto" {...noDrag}>
              <button className="rounded-lg px-2 py-1 text-xs font-semibold text-brand hover:bg-surface-2" onClick={() => setChanging((c) => !c)} aria-expanded={changing}>
                Change ▾
              </button>
              {changing && (
                <div role="menu" className="absolute bottom-8 left-0 z-30 w-64 rounded-xl border border-line bg-surface py-1 shadow-lg">
                  {arrival.options.map((opt) => (
                    <button
                      key={opt.id}
                      role="menuitem"
                      disabled={opt.id === o?.id}
                      onClick={() => {
                        setChanging(false);
                        actions.onChangeJourney!(item, opt.id);
                        setChanged(true);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-sm hover:bg-surface-2 disabled:opacity-50"
                    >
                      {opt.emoji} {opt.kind === "scenic" ? opt.title : opt.title} · {fmtDuration(opt.durationMin)}
                      {priceOf(opt.costUsd[0], opt.costUsd[1]) && <span className="text-muted"> · ~{priceOf(opt.costUsd[0], opt.costUsd[1])}</span>}
                      {opt.id === o?.id && " ✓"}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <MoveMenu item={item} actions={actions} />
          <IconBtn title={item.locked ? "Unlock" : "Lock (keep when regenerating)"} onClick={() => actions.onLock(item)}>{item.locked ? "🔓" : "🔒"}</IconBtn>
          <IconBtn title="Remove" onClick={() => actions.onDelete(item)}>🗑️</IconBtn>
        </div>
      )}
    </div>
  );
}

/** "✨ Picked for you: you love food · from NZ$118" → the picked-for-you part in bold. */
function WhyLine({ text }: { text: string }) {
  const m = text.match(/^(✨ Picked for you:[^·]*)(.*)$/);
  return (
    <p className="mt-2 text-[13px] leading-snug text-ink/80">
      {m ? (<><b className="font-semibold text-brand">{m[1].trim()}</b>{m[2] ? ` ${m[2].trim()}` : ""}</>) : text}
    </p>
  );
}
