import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { PARTNERS, enabledPartnerIds } from "@/lib/affiliates";

export const metadata: Metadata = { title: "Partner clicks", robots: { index: false, follow: false } };

type Row = { partner: string; page: string; clicks_7d: number; clicks_30d: number };

/** Admin only (see migration 010: add yourself to public.admins). Everyone else gets a 404. */
export default async function ClicksPage() {
  const { supabase, user } = await getUser();
  if (!user) notFound();
  const { data, error } = await supabase.rpc("affiliate_click_stats");
  if (error) notFound();
  const rows = (data ?? []) as Row[];

  const byPartner = new Map<string, { d7: number; d30: number }>();
  for (const r of rows) {
    const t = byPartner.get(r.partner) ?? { d7: 0, d30: 0 };
    t.d7 += Number(r.clicks_7d);
    t.d30 += Number(r.clicks_30d);
    byPartner.set(r.partner, t);
  }
  const enabled = enabledPartnerIds();
  const label = (id: string) => PARTNERS.find((p) => p.id === id)?.label ?? id;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <h1 className="font-display text-4xl font-semibold text-brand">📈 Partner clicks</h1>
      <p className="text-sm text-muted">
        Switched on: {enabled.length ? enabled.map(label).join(", ") : "none yet (add AFFILIATE_… variables in Vercel)"}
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
