"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import type { ParsedBooking } from "@/lib/schemas";

type Draft = ParsedBooking & { _key: number };

export function BookingModal({ tripId, open, onClose, onSave }: {
  tripId: string;
  open: boolean;
  onClose: () => void;
  onSave: (bookings: ParsedBooking[], rawSourcePath: string | null) => Promise<void>;
}) {
  const [mode, setMode] = useState<"paste" | "upload" | "manual">("paste");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [rawPath, setRawPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function reset() {
    setText(""); setFile(null); setDrafts(null); setRawPath(null); setError(""); setLoading(false);
  }

  async function parse() {
    setError("");
    setLoading(true);
    const fd = new FormData();
    fd.set("trip_id", tripId);
    if (mode === "paste") fd.set("text", text);
    if (mode === "upload" && file) fd.set("file", file);
    const res = await fetch("/api/bookings/parse", { method: "POST", body: fd });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) return setError(json.error ?? "Could not read that booking");
    if (!json.bookings.length) return setError("No flights or hotels found in that. Try another email or enter it manually.");
    setDrafts(json.bookings.map((b: ParsedBooking, i: number) => ({ ...b, _key: i })));
    setRawPath(json.raw_source_path);
  }

  function manual(type: "flight" | "hotel") {
    setDrafts([{ _key: Date.now(), type, provider: "", confirmation_no: "", start_at: "", end_at: "", origin: "", destination: "", address: "", flight_number: "" }]);
  }

  async function save() {
    if (!drafts) return;
    setLoading(true);
    await onSave(drafts.map(({ _key: _, ...b }) => b), rawPath); // eslint-disable-line @typescript-eslint/no-unused-vars
    reset();
    onClose();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 pb-[env(safe-area-inset-bottom,0px)] sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { reset(); onClose(); }}>
          <motion.div
            className="max-h-[90dvh] w-full max-w-lg overflow-auto rounded-t-3xl bg-surface p-6 sm:rounded-3xl"
            initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Add a booking ✈️🏨</h2>
              <button onClick={() => { reset(); onClose(); }} className="text-muted">✕</button>
            </div>

            {!drafts ? (
              <>
                <div className="mt-4 flex gap-1 rounded-full bg-surface-2 p-1 text-sm">
                  {(["paste", "upload", "manual"] as const).map((m) => (
                    <button key={m} onClick={() => setMode(m)} className={clsx("flex-1 rounded-full py-1.5 font-medium", mode === m ? "bg-surface shadow-sm" : "text-muted")}>
                      {m === "paste" ? "📋 Paste email" : m === "upload" ? "📄 Upload PDF" : "✍️ Manual"}
                    </button>
                  ))}
                </div>

                {mode === "paste" && (
                  <textarea className="input mt-4 h-48 font-mono text-xs" placeholder="Paste your flight or hotel confirmation email here…" value={text} onChange={(e) => setText(e.target.value)} />
                )}
                {mode === "upload" && (
                  <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line p-8 text-center hover:bg-surface-2">
                    <span className="text-3xl">📎</span>
                    <span className="mt-2 text-sm font-medium">{file ? file.name : "Choose a PDF or screenshot"}</span>
                    <span className="text-xs text-muted">Max 10 MB</span>
                    <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                  </label>
                )}
                {mode === "manual" ? (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <button className="btn-ghost py-6 text-base" onClick={() => manual("flight")}>✈️ Flight</button>
                    <button className="btn-ghost py-6 text-base" onClick={() => manual("hotel")}>🏨 Hotel</button>
                  </div>
                ) : (
                  <button
                    className="btn-primary mt-4 w-full"
                    disabled={loading || (mode === "paste" ? text.trim().length < 20 : !file)}
                    onClick={parse}
                  >
                    {loading ? "🔍 Reading your booking…" : "✨ Extract details"}
                  </button>
                )}
              </>
            ) : (
              <div className="mt-4 space-y-4">
                <p className="text-sm text-muted">Check these details, then save.</p>
                {drafts.map((d, i) => (
                  <DraftEditor key={d._key} draft={d} onChange={(nd) => setDrafts((xs) => xs!.map((x, j) => (j === i ? nd : x)))} onRemove={() => setDrafts((xs) => xs!.filter((_, j) => j !== i))} />
                ))}
                <div className="flex gap-2">
                  <button className="btn-ghost flex-1" onClick={() => setDrafts(null)}>← Back</button>
                  <button className="btn-primary flex-1" onClick={save} disabled={loading || !drafts.length}>Save {drafts.length > 1 ? `${drafts.length} bookings` : "booking"}</button>
                </div>
              </div>
            )}
            {error && <p className="mt-3 text-sm text-pin-ink">{error}</p>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** ISO string → value for <input type="datetime-local"> (keeps the wall-clock time shown on the booking). */
function toLocalInput(iso: string) {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  return m ? `${m[1]}T${m[2]}` : "";
}

function DraftEditor({ draft, onChange, onRemove }: { draft: Draft; onChange: (d: Draft) => void; onRemove: () => void }) {
  const f = (k: keyof ParsedBooking) => ({
    value: k === "start_at" || k === "end_at" ? toLocalInput(draft[k]) : (draft[k] as string),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...draft, [k]: e.target.value }),
    className: "input py-2 text-sm",
  });
  const isFlight = draft.type === "flight";
  return (
    <div className="rounded-2xl border border-line p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-semibold">{isFlight ? "✈️ Flight" : "🏨 Hotel"}</span>
        <button onClick={onRemove} className="text-xs text-muted hover:text-pin-ink">Remove</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2"><label className="label">{isFlight ? "Airline" : "Hotel"}</label><input {...f("provider")} /></div>
        {isFlight ? (
          <>
            <div><label className="label">From</label><input {...f("origin")} /></div>
            <div><label className="label">To</label><input {...f("destination")} /></div>
            <div><label className="label">Flight no.</label><input {...f("flight_number")} /></div>
          </>
        ) : (
          <div className="col-span-2"><label className="label">Address</label><input {...f("address")} /></div>
        )}
        <div><label className="label">Confirmation</label><input {...f("confirmation_no")} /></div>
        <div><label className="label">{isFlight ? "Departs" : "Check-in"}</label><input type="datetime-local" {...f("start_at")} /></div>
        <div><label className="label">{isFlight ? "Arrives" : "Check-out"}</label><input type="datetime-local" {...f("end_at")} /></div>
      </div>
    </div>
  );
}
