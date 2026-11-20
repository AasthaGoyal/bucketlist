import Link from "next/link";
import clsx from "clsx";

export type CountdownData = {
  id: string;
  title: string;
  flags: string;
  route: string;
  daysAway: number | null;
  happening: boolean;
  dateLabel: string | null;
  img: string | null;
  checks: { done: boolean; label: string }[];
};

/** ⏳ Big countdown to the next trip over a photo of the first stop, with a little checklist. */
export function TripCountdown({ t }: { t: CountdownData }) {
  const headline = t.happening
    ? "Your trip is happening now!"
    : t.daysAway != null && t.daysAway > 0
      ? `${t.daysAway} day${t.daysAway === 1 ? "" : "s"} to go`
      : "Your next trip";
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-brand text-white shadow-[0_12px_32px_rgba(11,58,126,0.22)]">
      {t.img && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.img} alt="" className="absolute inset-0 h-full w-full object-cover" aria-hidden />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-[#06213f]/92 via-[#06213f]/70 to-[#06213f]/25" aria-hidden />
      <div className="relative grid gap-6 p-6 sm:p-8 md:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-sun">⏳ Countdown</p>
          <p className="mt-1 font-display text-4xl font-semibold leading-tight sm:text-5xl">{headline}</p>
          <p className="mt-2 text-xl font-semibold">{t.flags} {t.title}</p>
          {t.route && <p className="mt-0.5 text-sm text-white/85">{t.route}</p>}
          {t.dateLabel && <p className="mt-0.5 text-sm text-white/85">📅 {t.dateLabel}</p>}
          <Link href={`/trips/${t.id}`} className="btn mt-5 bg-white text-brand hover:bg-white/90">Open trip →</Link>
        </div>
        <ul className="self-end rounded-[20px] bg-white/12 p-4 backdrop-blur-sm" aria-label="Trip checklist">
          {t.checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2 py-1 text-sm">
              <span className={clsx("grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold", c.done ? "bg-leaf text-[#06213f]" : "border-2 border-white/70")} aria-hidden>
                {c.done ? "✓" : ""}
              </span>
              <span className={c.done ? "" : "text-white/90"}>{c.label}</span>
              <span className="sr-only">{c.done ? "(done)" : "(to do)"}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
