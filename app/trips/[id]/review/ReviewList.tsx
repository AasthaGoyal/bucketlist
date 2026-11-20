"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import type { ItineraryItemRow } from "@/lib/schemas";
import { groupByDay } from "@/lib/itinerary";

/** 👍 / 👎 each place (saved instantly), then finish: marks the trip reviewed and its countries visited. */
export function ReviewList({ tripId, items, countries }: { tripId: string; items: ItineraryItemRow[]; countries: { code: string; name: string }[] }) {
  const supabase = createClient();
  const router = useRouter();
  const [votes, setVotes] = useState<Record<string, 1 | -1 | null>>(() => Object.fromEntries(items.map((i) => [i.id, i.feedback ?? null])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const days = groupByDay(items, Math.max(1, ...items.map((i) => i.day_index + 1))).map((d, k) => ({ k, d })).filter((x) => x.d.length);
  const rated = Object.values(votes).filter((v) => v != null).length;

  async function vote(id: string, v: 1 | -1) {
    const next = votes[id] === v ? null : v;
    setVotes((x) => ({ ...x, [id]: next }));
    const { error } = await supabase.from("itinerary_items").update({ feedback: next }).eq("id", id);
    if (error) setError(/feedback/.test(error.message) ? "Ratings need a quick database update (migration 006)." : error.message);
  }

  async function finish() {
    setBusy(true);
    setError("");
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user!.id;
    const { error: e1 } = await supabase.from("trips").update({ rated_at: new Date().toISOString() }).eq("id", tripId);
    if (e1) {
      setBusy(false);
      return setError(/rated_at/.test(e1.message) ? "Ratings need a quick database update (migration 006)." : e1.message);
    }
    // colour the trip's countries green on the Dream map
    const { data: existing } = await supabase.from("bucket_list_items").select("id, country_code").eq("user_id", uid).is("place_name", null);
    for (const c of countries) {
      const row = (existing ?? []).find((r) => r.country_code === c.code);
      if (row) await supabase.from("bucket_list_items").update({ status: "visited" }).eq("id", row.id);
      else await supabase.from("bucket_list_items").insert({ user_id: uid, country_code: c.code, country_name: c.name, status: "visited" });
    }
    router.push("/home?rated=1");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <p className="text-lg text-muted">
        Tap 👍 or 👎 for the places you went. We&apos;ll never suggest a 👎 place again, and future plans lean towards what you loved.
      </p>
      {days.map(({ k, d }) => (
        <section key={k} className="card overflow-hidden">
          <h2 className="border-b border-line bg-surface-2 px-5 py-2 font-display text-xl font-semibold text-brand">Day {k + 1}</h2>
          <ul className="divide-y divide-line">
            {d.map((it) => (
              <li key={it.id} className="flex items-center gap-3 px-5 py-3">
                <span className="text-2xl" aria-hidden>{it.emoji}</span>
                <span className="min-w-0 flex-1 font-medium">{it.title}</span>
                {([1, -1] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => vote(it.id, v)}
                    aria-pressed={votes[it.id] === v}
                    aria-label={`${v === 1 ? "Loved" : "Didn't like"} ${it.title}`}
                    className={clsx(
                      "grid h-10 w-10 place-items-center rounded-full border text-lg transition",
                      votes[it.id] === v ? (v === 1 ? "border-sea bg-leaf-tint" : "border-pin-ink bg-pin-tint") : "border-line bg-white hover:bg-surface-2",
                    )}
                  >
                    {v === 1 ? "👍" : "👎"}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!items.length && <p className="card p-6 text-muted">No places to rate on this trip, but you can still mark it done.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-sun-tint p-5">
        <p className="text-sm">
          {rated} of {items.length} rated.
          {countries.length > 0 && <> Finishing marks <b>{countries.map((c) => c.name).join(", ")}</b> as visited on your Dream map 🛂</>}
        </p>
        <button className="btn-cta px-6 py-3" onClick={finish} disabled={busy}>{busy ? "Saving…" : "✅ Done, save my review"}</button>
      </div>
      {error && <p className="text-sm font-medium text-pin-ink">{error}</p>}
    </div>
  );
}
