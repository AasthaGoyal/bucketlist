"use client";
import Link from "next/link";
import { Postcard } from "@/components/postcard/Postcard";
import { useBucket } from "./useBucket";

export type MonthCard = {
  id: string;
  code: string;
  name: string;
  flag: string;
  spot: string;
  img: string | null;
  /** phone-sized 4:3 crops (inspoSrcSet card), so phones don't download the 960px photo */
  srcSet?: string;
  kind: "best" | "shoulder";
  bestLabel: string;
  days: number;
  dailyUsd: number;
  why: string;
};

/** A scrolling row of postcards: places that are lovely next month. */
export function PerfectNextMonth({ month, cards, onList }: { month: string; cards: MonthCard[]; onList: string[] }) {
  const bucket = useBucket(onList);
  return (
    <section>
      <div className="mb-4">
        <h2 className="font-display text-3xl font-semibold text-brand">✨ Perfect in {month}</h2>
        <p className="text-muted">Great weather (or great value) next month, picked for how you like to travel.</p>
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-5 overflow-x-auto px-4 pb-4 pt-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
        {cards.map((c) => (
          <Postcard key={c.id} img={c.img} srcSet={c.srcSet} sizes="(min-width: 640px) 360px, 78vw" alt={`${c.spot}, ${c.name}`} caption={`${c.spot}, ${c.name}`} stamp={c.flag} className="w-[78vw] max-w-[340px] shrink-0 snap-start sm:w-auto sm:max-w-none">
            <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
              {c.kind === "best" ? (
                <span className="rounded-full bg-sun-tint px-2.5 py-1 font-semibold text-ink">✨ Best time to go</span>
              ) : (
                <span className="rounded-full bg-leaf-tint px-2.5 py-1 font-semibold text-sea">💸 Good value, fewer crowds</span>
              )}
              <span className="rounded-full bg-surface-2 px-2.5 py-1 font-medium">🗓️ {c.days} days</span>
              <span className="rounded-full bg-surface-2 px-2.5 py-1 font-medium">~${c.dailyUsd}/day</span>
            </div>
            <p className="mt-2 text-sm text-muted">{c.why}</p>
            <div className="mt-auto flex items-center justify-between gap-2 pt-3">
              <button
                onClick={() => bucket.add(c.code, c.name)}
                disabled={bucket.has(c.code) || bucket.busy === c.code}
                className="text-sm font-semibold text-pin-ink disabled:text-sea"
              >
                {bucket.has(c.code) ? "💛 On your list" : "❤️ Add to list"}
              </button>
              <Link href={`/explore?add=${c.id}`} className="text-sm font-semibold text-brand underline underline-offset-4">Plan this →</Link>
            </div>
          </Postcard>
        ))}
      </div>
    </section>
  );
}
