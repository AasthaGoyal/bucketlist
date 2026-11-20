"use client";
import { useState } from "react";
import clsx from "clsx";
import type { Leg as TransportLeg } from "@/lib/transport";
import { chosenOption } from "@/lib/transport";
import { fmtDuration } from "@/lib/itinerary";

/** One journey between two stops, with switchable options (scenic / fastest / …) and details. */
export function LegRow({ leg, money, onChoose, compact }: {
  leg: TransportLeg | undefined;
  money: (usd: number) => string;
  onChoose: (optionId: string) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!leg) {
    return <div className="my-1 ml-6 h-9 w-64 animate-pulse rounded-xl bg-surface-2" aria-label="Loading journey" />;
  }
  const o = chosenOption(leg);
  if (!o) return null;
  const range = (lo: number, hi: number) => `${money(lo)}${hi > lo ? `–${money(hi)}` : ""}`;

  return (
    <div className={clsx("rounded-xl border px-3 py-2", o.kind === "scenic" ? "border-sea/40 bg-sea/5" : "border-line bg-surface")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="text-lg">{o.emoji}</span>
        <span className="font-semibold">{leg.from.name} → {leg.to.name}</span>
        <span className="text-muted">
          · {o.title}
          {o.kind === "scenic" && " 🌄"} · {fmtDuration(o.durationMin)}
          {o.changes === 0 ? " · direct" : o.changes ? ` · ${o.changes} change${o.changes > 1 ? "s" : ""}` : ""} · ~{range(o.costUsd[0], o.costUsd[1])}
        </span>
        {o.live && <span className="rounded-full bg-sky/15 px-2 py-0.5 text-[11px] font-semibold text-sky" title="Duration from today's timetable">⏱ live</span>}
        {!compact && (
          <button className="ml-auto text-xs font-medium text-brand" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? "Less" : leg.options.length > 1 ? "Options & details" : "Details"}
          </button>
        )}
      </div>

      {open && (
        <div className="mt-2 space-y-2 border-t border-line pt-2">
          {leg.options.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {leg.options.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChoose(opt.id)}
                  className={clsx(
                    "rounded-full border px-3 py-1 text-xs font-medium",
                    opt.id === o.id ? "border-brand bg-brand/10 text-brand" : "border-line hover:bg-surface-2",
                  )}
                >
                  {opt.emoji} {opt.kind === "scenic" ? "Scenic" : opt.title} · {fmtDuration(opt.durationMin)} · ~{money(Math.round((opt.costUsd[0] + opt.costUsd[1]) / 2))}
                </button>
              ))}
            </div>
          )}
          {o.why && <p className="text-sm">🌄 {o.why}</p>}
          <ul className="space-y-0.5 text-xs text-muted">
            {o.seat && <li>💺 {o.seat}</li>}
            {o.reservation && <li>🎫 {o.reservation}</li>}
            {o.season && <li>📅 {o.season}</li>}
            {!o.live && <li>Times and prices are typical estimates; check before you book.</li>}
          </ul>
          <div className="flex flex-wrap gap-3 text-xs font-medium">
            {o.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="text-brand underline">
                {l.label} ↗
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
