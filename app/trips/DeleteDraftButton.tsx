"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Inline two-step delete (no browser popups). */
export function DeleteDraftButton({ tripId }: { tripId: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!confirm) {
    return (
      <button onClick={() => setConfirm(true)} className="rounded-lg px-2 py-1 text-muted hover:bg-surface-2 hover:text-pin-ink" aria-label="Delete draft">
        🗑️
      </button>
    );
  }
  return (
    <span className="flex items-center gap-1 text-sm">
      <button
        disabled={busy}
        className="rounded-full bg-pin-ink px-3 py-1 font-semibold text-white"
        onClick={async () => {
          setBusy(true);
          await createClient().from("trips").delete().eq("id", tripId);
          router.refresh();
        }}
      >
        {busy ? "…" : "Delete"}
      </button>
      <button className="rounded-full px-2 py-1 text-muted" onClick={() => setConfirm(false)}>Cancel</button>
    </span>
  );
}
