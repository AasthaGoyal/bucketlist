import Link from "next/link";
import { Stamp } from "@/components/postcard/Stamp";
import { countryByMapCode, flag } from "@/lib/guide/search";

type Row = { country_code: string; country_name: string };

/** Visited countries as passport stamps, bucket-list ones as dashed "next stamps". */
export function Passport({ visited, wanted, total = 195 }: { visited: Row[]; wanted: Row[]; total?: number }) {
  const pct = Math.round((visited.length / total) * 100);
  const f = (r: Row) => {
    const g = countryByMapCode(r.country_code);
    return g ? flag(g.iso2) : "🌍";
  };
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dashed border-line bg-[repeating-linear-gradient(135deg,var(--surface-2)_0_10px,#fff_10px_20px)] px-6 py-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-brand">🛂 Your passport</h2>
          <p className="text-sm text-muted">Every stamp is a country you&apos;ve explored.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative h-16 w-16" aria-hidden>
            <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--surface-2)" strokeWidth="4" />
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--leaf)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${Math.max(pct, visited.length ? 2 : 0) * 0.974} 100`} />
            </svg>
            <span className="absolute inset-0 grid place-items-center text-xs font-bold text-brand">{pct}%</span>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-brand">{visited.length} / {total}</p>
            <p className="text-xs text-muted">countries visited</p>
          </div>
        </div>
      </div>
      <div className="p-6">
        {visited.length ? (
          <div className="flex flex-wrap gap-4">
            {visited.map((r, k) => <Stamp key={r.country_code} flag={f(r)} name={r.country_name} index={k} sub="Visited" />)}
          </div>
        ) : (
          <p className="text-muted">
            No stamps yet. <Link href="/map" className="font-semibold text-brand underline underline-offset-4">Mark the countries you&apos;ve visited</Link> and watch your passport fill up.
          </p>
        )}
        {wanted.length > 0 && (
          <>
            <h3 className="mb-3 mt-6 text-sm font-semibold uppercase tracking-wider text-muted">Next stamps, from your bucket list</h3>
            <div className="flex flex-wrap gap-4">
              {wanted.slice(0, 10).map((r, k) => <Stamp key={r.country_code} flag={f(r)} name={r.country_name} index={k} ghost />)}
            </div>
          </>
        )}
        <Link href="/map" className="btn-ghost mt-6">🗺️ Open my Dream map</Link>
      </div>
    </section>
  );
}
