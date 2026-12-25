import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { PARTNERS, enabledPartnerIds } from "@/lib/affiliates";
import { maxDailyPlacesCalls } from "@/lib/usage";
import { CLICKS_LIVE_FROM } from "@/lib/click-log";
import { CALL_LABELS, geminiCallStats, seconds } from "@/lib/ai/call-stats";
import { GEMINI_BUDGET_MS, QUERIES_LIMIT_MS } from "@/lib/ai/gemini";

export const metadata: Metadata = { title: "Clicks & usage", robots: { index: false, follow: false } };

type Row = { partner: string; page: string; clicks_7d: number; clicks_30d: number };

/**
 * Admin only (see migration 010: add yourself to public.admins). Signed out → sign in and come back here;
 * signed in but not an admin → a short "admins only" note (it used to be a 404, which looked like a broken page).
 */
export default async function ClicksPage() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fclicks");
  // From the day the browser-reported clicks went live (migration 014); before 014 is run, the old 30-day stats
  let { data, error } = await supabase.rpc("affiliate_click_stats_since", { since: CLICKS_LIVE_FROM });
  const sinceLive = !error;
  if (error && !/admins only/i.test(error.message)) ({ data, error } = await supabase.rpc("affiliate_click_stats"));
  if (error) return <AdminOnly reason={/admins only/i.test(error.message) ? "not-admin" : "no-stats"} />;
  const rows = (data ?? []) as Row[];
  // Google Places usage (migration 011); empty if that migration isn't run yet
  const { data: usage } = await supabase.rpc("usage_report");
  const places = ((usage ?? []) as { day: string; kind: string; calls: number }[]).filter((u) => u.kind === "places");
  const cap = maxDailyPlacesCalls();
  // Gemini calls per NZ day (migration 015); null if that migration isn't run yet
  const gemini = await geminiCallStats(supabase);

  const byPartner = new Map<string, { d7: number; d30: number }>();
  for (const r of rows) {
    const t = byPartner.get(r.partner) ?? { d7: 0, d30: 0 };
    t.d7 += Number(r.clicks_7d);
    t.d30 += Number(r.clicks_30d);
    byPartner.set(r.partner, t);
  }
  const enabled = enabledPartnerIds();
  const liveDay = new Date(CLICKS_LIVE_FROM).toLocaleDateString("en-NZ", { day: "numeric", month: "long", year: "numeric", timeZone: "Pacific/Auckland" });
  const label = (id: string) => PARTNERS.find((p) => p.id === id)?.label ?? id;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <h1 className="font-display text-4xl font-semibold text-brand">📈 Clicks & usage</h1>
      <p className="text-sm text-muted">
        Switched on: {enabled.length ? enabled.map(label).join(", ") : "none yet (add AFFILIATE_… variables in Vercel)"}
      </p>

      <section className="card overflow-x-auto p-5">
        <h2 className="font-display text-2xl font-semibold text-brand">🗺️ Google Places searches</h2>
        <p className="mt-1 text-sm text-muted">Live searches per day (UTC). Daily cap: {cap}. Cached results don&apos;t count. Google gives 1,000 free a month, then about US$0.04 each.</p>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-1">Day</th><th className="text-right">Searches</th></tr></thead>
          <tbody>
            {places.map((u) => (
              <tr key={u.day} className="border-t border-line">
                <td className="py-1.5">{u.day}</td>
                <td className={u.calls >= cap ? "text-right font-semibold text-pin-ink" : "text-right"}>{Math.min(u.calls, cap)}{u.calls > cap ? " (cap reached)" : ""}</td>
              </tr>
            ))}
            {places.length === 0 && <tr><td colSpan={2} className="py-3 text-muted">No live searches counted yet.</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card overflow-x-auto p-5">
        <h2 className="font-display text-2xl font-semibold text-brand">✨ Gemini calls</h2>
        <p className="mt-1 text-sm text-muted">
          Last 14 days, NZ time. Building a plan has two steps. Step 1 may take up to {seconds(QUERIES_LIMIT_MS)}, and both steps together get {seconds(GEMINI_BUDGET_MS)}; after that the plan is built without Gemini. &ldquo;Typical&rdquo; is the middle call; 9 in 10 calls were faster than &ldquo;slow&rdquo;.
        </p>
        {gemini === null ? (
          <p className="mt-3 text-sm text-muted">The Gemini stats aren&apos;t available. Run migration 015 in the Supabase SQL editor, then reload.</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-muted">
              <tr><th className="py-1">Day</th><th>Call</th><th className="text-right">Calls</th><th className="text-right">OK</th><th className="text-right">Timeouts</th><th className="text-right">Errors</th><th className="text-right">Typical</th><th className="text-right">Slow</th></tr>
            </thead>
            <tbody>
              {gemini.map((g) => (
                <tr key={g.day + g.label} className="border-t border-line">
                  <td className="py-1.5">{g.day}</td>
                  <td>{CALL_LABELS[g.label] ?? g.label}</td>
                  <td className="text-right">{g.calls}</td>
                  <td className="text-right">{g.ok}</td>
                  <td className={g.timeouts ? "text-right font-semibold text-pin-ink" : "text-right"}>{g.timeouts}</td>
                  <td className={g.errors ? "text-right font-semibold text-pin-ink" : "text-right"}>{g.errors}</td>
                  <td className="text-right">{seconds(g.median_ms)}</td>
                  <td className="text-right">{seconds(g.p90_ms)}</td>
                </tr>
              ))}
              {gemini.length === 0 && <tr><td colSpan={8} className="py-3 text-muted">No Gemini calls in the last 14 days.</td></tr>}
            </tbody>
          </table>
        )}
      </section>

      <p className="rounded-xl bg-sun-tint px-4 py-3 text-sm">
        {sinceLive
          ? `Counting from ${liveDay}, when clicks started being reported by the visitor's browser. Earlier numbers included bots and link checkers, so they're left out (the old rows are kept).`
          : `These numbers include clicks from before ${liveDay}, which include bots and link checkers. Run migration 014 to count only from ${liveDay}.`}
      </p>

      <section className="card overflow-x-auto p-5">
        <h2 className="font-display text-2xl font-semibold text-brand">By partner</h2>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-1">Partner</th><th className="text-right">7 days</th><th className="text-right">30 days</th></tr></thead>
          <tbody>
            {[...byPartner].sort((a, b) => b[1].d30 - a[1].d30).map(([p, t]) => (
              <tr key={p} className="border-t border-line"><td className="py-1.5">{label(p)}</td><td className="text-right">{t.d7}</td><td className="text-right">{t.d30}</td></tr>
            ))}
            {byPartner.size === 0 && <tr><td colSpan={3} className="py-3 text-muted">No clicks in the last 30 days.</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card overflow-x-auto p-5">
        <h2 className="font-display text-2xl font-semibold text-brand">By page</h2>
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-1">Page</th><th>Partner</th><th className="text-right">7 days</th><th className="text-right">30 days</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.partner + r.page} className="border-t border-line">
                <td className="py-1.5">{r.page}</td><td>{label(r.partner)}</td><td className="text-right">{r.clicks_7d}</td><td className="text-right">{r.clicks_30d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function AdminOnly({ reason }: { reason: "not-admin" | "no-stats" }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-display text-4xl font-semibold text-brand">📈 Clicks & usage</h1>
      <div className="card space-y-2 p-5 text-sm">
        {reason === "not-admin" ? (
          <>
            <p className="font-semibold">This page is for site admins only.</p>
            <p className="text-muted">If this is your site, add your account once in the Supabase SQL editor (see migration 010), then reload.</p>
          </>
        ) : (
          <>
            <p className="font-semibold">The click stats aren&apos;t available yet.</p>
            <p className="text-muted">Run migration 010 (and 012) in the Supabase SQL editor, then reload.</p>
          </>
        )}
      </div>
    </div>
  );
}
