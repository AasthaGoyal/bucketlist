"use client";
import { useEffect, useState } from "react";
import { isNativeApp, isShareCancel, nativeShareFile } from "@/lib/native";

type Format = "story" | "square";
const FORMATS: { id: Format; label: string; hint: string }[] = [
  { id: "story", label: "📱 Story", hint: "Instagram & WhatsApp Stories" },
  { id: "square", label: "⬜ Square", hint: "Posts & LinkedIn" },
];

/** "📸 Share my passport": preview the image, then share it (phones) or download it. */
export function PassportShare({ visitedCount }: { visitedCount: number }) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>("story");
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [note, setNote] = useState("");
  // inside the phone app the native share sheet does both sharing and "Save image"
  const [inApp, setInApp] = useState(false);

  // the image changes when stamps change, so each opening gets a fresh one
  const [version, setVersion] = useState(0);
  const src = `/api/passport?format=${format}&v=${version}`;

  useEffect(() => {
    if (isNativeApp()) {
      setInApp(true);
      setCanShareFiles(true);
      return;
    }
    try {
      const probe = new File([new Blob()], "x.png", { type: "image/png" });
      setCanShareFiles(typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] }));
    } catch {
      setCanShareFiles(false);
    }
  }, []);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (visitedCount === 0) {
    return <p className="text-sm text-muted">Mark a country as visited to make your shareable passport 📸</p>;
  }

  async function getFile() {
    const res = await fetch(src);
    if (!res.ok) throw new Error("Couldn't make the image");
    return new File([await res.blob()], "bucketlist-passport.png", { type: "image/png" });
  }

  async function share() {
    setBusy(true);
    setNote("");
    try {
      const file = await getFile();
      const text = "My travel passport 🌍 Plan yours free at mybucketlist.travel";
      if (inApp) await nativeShareFile(file, text);
      else await navigator.share({ files: [file], text });
    } catch (e) {
      if (!isShareCancel(e)) setNote(inApp ? "Sharing didn't work. Please try again." : "Sharing didn't work here. Use Download instead.");
    }
    setBusy(false);
  }

  async function download() {
    setBusy(true);
    setNote("");
    try {
      const file = await getFile();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      setNote("Saved ✅ Post it to your story and tag us!");
    } catch {
      setNote("Couldn't make the image. Please try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <button
        type="button"
        className="btn-cta px-5 py-2.5"
        onClick={() => {
          setVersion((v) => v + 1);
          setOpen(true);
        }}
      >
        📸 Share my passport
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Share your travel passport"
            className="card flex max-h-[95dvh] w-full max-w-md flex-col gap-3 overflow-y-auto p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-brand">Your travel passport</h3>
                <p className="text-sm text-muted">Share it and show the world where you&apos;ve been.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-muted hover:text-ink" aria-label="Close">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  aria-pressed={format === f.id}
                  className={`rounded-xl px-3 py-2 text-left text-sm ring-1 ${format === f.id ? "bg-sun-tint ring-brand" : "ring-line hover:bg-surface-2"}`}
                >
                  <span className="block font-semibold">{f.label}</span>
                  <span className="block text-xs text-muted">{f.hint}</span>
                </button>
              ))}
            </div>

            <div className={`relative mx-auto w-full overflow-hidden rounded-xl bg-surface-2 ring-1 ring-line ${format === "story" ? "aspect-[9/16] max-w-[260px]" : "aspect-square max-w-[340px]"}`}>
              {!loaded && !failed && <div className="absolute inset-0 grid place-items-center text-sm text-muted">Making your passport…</div>}
              {failed && <div className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-pin-ink">Couldn&apos;t make the image. Close and try again.</div>}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={src}
                src={src}
                alt="Your travel passport"
                onLoad={() => setLoaded(true)}
                onError={() => setFailed(true)}
                className={`h-full w-full object-contain transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}
              />
            </div>

            <div className="flex gap-2">
              {canShareFiles && (
                <button type="button" className="btn-cta flex-1" onClick={share} disabled={busy || !loaded}>
                  {busy ? "One moment…" : inApp ? "📤 Share or save" : "📤 Share"}
                </button>
              )}
              {!inApp && (
                <button type="button" className={canShareFiles ? "btn-ghost flex-1" : "btn-cta flex-1"} onClick={download} disabled={busy || !loaded}>
                  ⬇️ Download
                </button>
              )}
            </div>
            {note && <p className="text-center text-sm text-muted">{note}</p>}
          </div>
        </div>
      )}
    </>
  );
}
