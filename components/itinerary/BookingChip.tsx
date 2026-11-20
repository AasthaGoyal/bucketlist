import type { BookingRow } from "@/lib/schemas";
import { LOCALE } from "@/lib/itinerary";

const LABEL = {
  depart: "✈️ Depart",
  arrive: "🛬 Arrive",
  checkin: "🏨 Check-in",
  checkout: "🧳 Check-out",
  staying: "🛏️",
} as const;

export function BookingChip({ booking, kind }: { booking: BookingRow; kind: keyof typeof LABEL }) {
  const time = kind === "depart" || kind === "checkin" ? booking.start_at : kind === "staying" ? null : booking.end_at;
  const t = time ? new Date(time).toLocaleTimeString(LOCALE, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }) : "";
  const detail = booking.type === "flight" ? (kind === "depart" ? booking.origin : booking.destination) : booking.provider;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ background: "color-mix(in srgb, var(--sky) 15%, transparent)", color: "var(--sky)" }}
      title={`${booking.provider ?? ""} ${booking.confirmation_no ?? ""}`}
    >
      {LABEL[kind]} {t} {detail && `· ${detail}`}
    </span>
  );
}
