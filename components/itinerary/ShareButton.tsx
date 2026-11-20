"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 🔗 Share: create / copy / turn off a read-only link (no bookings or budget are shared). */
export function ShareButton({ tripId, initialToken }: { tripId: string; initialToken: string | null }) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState(initialToken);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const url = token && typeof window !== "undefined" ? `${window.location.origin}/share/${token}` : "";

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  async function setShare(next: string | null) {
    setBusy(true);
    setMsg("");
    const { error } = await createClient().from("trips").update({ share_token: next }).eq("id", tripId);
    setBusy(false);
    if (error) {
      setMsg(/share_token/.test(error.message) ? "Sharing needs a quick database update (migration 006)." : error.message);
      return;
    }
    setToken(next);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMsg("✅ Link copied");
    } catch {
      setMsg("Select the link and copy it");
    }
  }

  return (
    <div ref={box} className="relative">
      <button className="btn-ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        🔗 Share{token ? <span className="h-2 w-2 rounded-full bg-leaf" aria-label="(link on)" /> : null}
      </button>
      {open && (
        <div className="absolute left-0 top-12 z-40 w-[min(22rem,85vw)] rounded-[20px] border border-line bg-white p-4 shadow-lg">
          <p className="font-display text-lg font-semibold text-brand">Share this trip</p>
          <p className="mt-0.5 text-xs text-muted">Anyone with the link can view the plan and map. They can&apos;t edit it, and your bookings and budget stay private.</p>
          {token ? (
            <>
              <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="input mt-3 py-2 text-xs" aria-label="Share link" />
              <div className="mt-2 flex flex-wrap gap-2">
                <button className="btn-primary flex-1" onClick={copy}>📋 Copy link</button>
                <a className="btn-ghost" href={url} target="_blank" rel="noreferrer">Open ↗</a>
              </div>
              <button className="mt-3 text-xs font-semibold text-pin-ink underline underline-offset-2" disabled={busy} onClick={() => setShare(null)}>
                Turn off link
              </button>
            </>
          ) : (
            <button className="btn-primary mt-3 w-full" disabled={busy} onClick={() => setShare(newToken())}>
              {busy ? "Creating…" : "Create a share link"}
            </button>
          )}
          {msg && <p className="mt-2 text-xs font-medium text-sea">{msg}</p>}
        </div>
      )}
    </div>
  );
}
