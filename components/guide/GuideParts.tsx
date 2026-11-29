import { MONTHS, monthKinds, type ClimateSummary } from "@/lib/climate";

/** Shared pieces of the guide, itinerary and city pages. */

export const TIERS = [
  { name: "Backpacker", emoji: "🎒", what: "hostels, street food, public transport" },
  { name: "Comfortable", emoji: "🧳", what: "3★ hotels, sit-down meals, a few paid sights" },
  { name: "Luxury", emoji: "💎", what: "boutique hotels, fine dining, private tours" },
];

export function MonthStrip({ climate, best, busy }: { climate: ClimateSummary | null; best: number[]; busy: number[] }) {
  const kinds = climate ? monthKinds(climate) : null;
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
      {MONTHS.map((m, i) => {
        const n = climate?.normals[i];
        const isBest = best.includes(i);
        const isValue = kinds?.[i].weather === "shoulder";
        const isBusy = busy.includes(i);
        return (
          <div
            key={m}
            className={`rounded-xl p-2 text-center ring-1 ${isBest ? "bg-leaf-tint ring-leaf/40" : isValue ? "bg-sun-tint ring-sun/50" : "bg-surface ring-line"}`}
          >
            <p className="text-sm font-bold">{m}</p>
            {n && (
              <>
                <p className="text-xs text-ink">{Math.round(n.high)}° / {Math.round(n.low)}°</p>
                <p className="text-[11px] text-muted">💧 {Math.round(n.rainMm)} mm</p>
              </>
            )}
            <p className="mt-1 text-[11px] font-semibold">
              {isBest ? <span className="text-sea">Best</span> : isValue ? <span className="text-ink">Value</span> : null}
              {isBusy && <span className="block text-pin-ink">Busy</span>}
            </p>
          </div>
        );
      })}
    </div>
  );
}
