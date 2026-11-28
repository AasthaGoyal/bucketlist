"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

/** Final check before saving: name the trip, confirm dates, see the totals. */
export function SaveTripDialog({ open, defaultTitle, startDate, days, budgetLabel, emptyDays, onClose, onSave }: {
  open: boolean;
  defaultTitle: string;
  startDate: string | null;
  days: number;
  budgetLabel: string;
  emptyDays: number;
  onClose: () => void;
  onSave: (title: string, startDate: string | null) => Promise<void>;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [date, setDate] = useState(startDate ?? "");
  const [busy, setBusy] = useState(false);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 pb-[env(safe-area-inset-bottom,0px)] sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.form
            className="w-full max-w-md rounded-t-3xl bg-surface p-6 sm:rounded-3xl"
            initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              await onSave(title.trim() || defaultTitle, date || null);
              setBusy(false);
            }}
          >
            <h2 className="font-display text-2xl font-bold">Save your trip 💾</h2>
            <p className="mt-1 text-sm text-muted">It&apos;ll live under <b>Trips</b> so you can come back any time. You can keep editing after saving.</p>
            <div className="mt-5 space-y-4">
              <div>
                <label className="label" htmlFor="trip-title">Trip name</label>
                <input id="trip-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
              </div>
              <div>
                <label className="label" htmlFor="trip-date">Start date</label>
                <input id="trip-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="flex gap-3 rounded-xl bg-surface-2 p-3 text-sm">
                <span>🗓 <b>{days}</b> day{days === 1 ? "" : "s"}</span>
                <span>💰 {budgetLabel}</span>
              </div>
              {emptyDays > 0 && (
                <p className="text-sm text-pin-ink">
                  ⚠️ {emptyDays} day{emptyDays === 1 ? " has" : "s have"} nothing planned yet. That&apos;s fine; you can fill {emptyDays === 1 ? "it" : "them"} later.
                </p>
              )}
            </div>
            <div className="mt-6 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancel</button>
              <button className="btn-cta flex-1" disabled={busy}>{busy ? "Saving…" : "Save trip"}</button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
