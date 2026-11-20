import type { StopArrival } from "./schemas";

/** The itinerary row representing the journey into a stop. */
export function journeyCard(tripId: string, stopId: string, day: number, from: string, to: string, o: StopArrival["option"]) {
  const label = o.kind === "scenic" ? o.title : o.kind === "flight" ? "Flight" : o.kind === "ferry" ? "Ferry" : o.title;
  const extras = [o.why, o.seat ? `💺 ${o.seat}` : null, o.reservation ? `🎫 ${o.reservation}` : null].filter(Boolean).join(" ");
  return {
    trip_id: tripId,
    stop_id: stopId,
    day_index: day,
    sort_order: 0,
    time_slot: "morning" as const,
    title: `${label}: ${from} → ${to}`,
    emoji: o.emoji,
    category: "transport",
    place_id: null,
    est_cost: o.cost,
    duration_min: o.durationMin,
    why_for_you: extras || `${o.changes === 0 ? "Direct" : "Travel"} · times are typical; check before you go.`,
    locked: true,
  };
}
