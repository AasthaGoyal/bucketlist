import { describe, expect, it } from "vitest";
import { bookingsForDay, groupByDay, moveItem, toWallClockUtc } from "@/lib/itinerary";
import { sanitizeItinerary } from "@/lib/ai/shared";
import { ItinerarySchema, type BookingRow, type ItineraryItemRow } from "@/lib/schemas";

const item = (id: string, day: number, order: number): ItineraryItemRow => ({
  id, trip_id: "t", day_index: day, sort_order: order, time_slot: "morning", title: id, emoji: "📍",
  category: null, place_id: null, address: null, rating: null, review_count: null, est_cost: 10,
  duration_min: 60, lat: null, lng: null, why_for_you: null, locked: false,
});

describe("moveItem", () => {
  const items = [item("a", 0, 10), item("b", 0, 20), item("c", 1, 10)];

  it("moves across days and renumbers both days", () => {
    const { items: next, changed } = moveItem(items, 2, "a", 1, 0);
    const g = groupByDay(next, 2);
    expect(g[0].map((i) => i.id)).toEqual(["b"]);
    expect(g[1].map((i) => i.id)).toEqual(["a", "c"]);
    expect(changed.map((c) => c.id).sort()).toEqual(["a", "b", "c"]);
  });

  it("reorders within a day", () => {
    const { items: next } = moveItem(items, 2, "b", 0, 0);
    expect(groupByDay(next, 2)[0].map((i) => i.id)).toEqual(["b", "a"]);
  });

  it("drops onto an empty day", () => {
    const { items: next } = moveItem(items, 3, "c", 2, 99);
    expect(groupByDay(next, 3)[2].map((i) => i.id)).toEqual(["c"]);
  });
});

describe("bookings timeline", () => {
  const flight: BookingRow = {
    id: "f", trip_id: "t", type: "flight", provider: "TAP", confirmation_no: "X",
    start_at: "2026-03-01T08:00:00Z", end_at: "2026-03-01T11:00:00Z", origin: "LHR", destination: "LIS", address: null,
  };
  const hotel: BookingRow = {
    id: "h", trip_id: "t", type: "hotel", provider: "Casa", confirmation_no: null,
    start_at: "2026-03-01T15:00:00Z", end_at: "2026-03-04T11:00:00Z", origin: null, destination: null, address: "Alfama",
  };
  it("places flights and hotel stays on the right days", () => {
    expect(bookingsForDay([flight, hotel], "2026-03-01", 0).map((b) => b.kind)).toEqual(["depart", "checkin"]);
    expect(bookingsForDay([flight, hotel], "2026-03-01", 1).map((b) => b.kind)).toEqual(["staying"]);
    expect(bookingsForDay([flight, hotel], "2026-03-01", 3).map((b) => b.kind)).toEqual(["checkout"]);
  });
  it("normalises booking datetimes to wall-clock UTC", () => {
    expect(toWallClockUtc("2026-03-01T14:30:00+01:00")).toBe("2026-03-01T14:30:00Z");
    expect(toWallClockUtc("2026-03-01T14:30")).toBe("2026-03-01T14:30:00Z");
    expect(toWallClockUtc("")).toBeNull();
  });
});

describe("itinerary output guard", () => {
  it("validates the schema and drops invented place ids and out-of-range days", () => {
    const raw = ItinerarySchema.parse({
      cover_emoji: "🇵🇹",
      summary: "s",
      days: [
        { day_index: 0, theme: "t", neighborhood: "n", activities: [
          { place_id: "real", title: "Real", emoji: "🍷", category: "bar", time_slot: "evening", est_cost: 20, duration_min: 90, why_for_you: "w" },
          { place_id: "made-up", title: "Fake", emoji: "❓", category: "x", time_slot: "morning", est_cost: 0, duration_min: 30, why_for_you: "w" },
          { place_id: "", title: "Stroll", emoji: "🚶", category: "walk", time_slot: "afternoon", est_cost: 0, duration_min: 60, why_for_you: "w" },
        ] },
        { day_index: 5, theme: "t", neighborhood: "n", activities: [] },
      ],
    });
    const clean = sanitizeItinerary(raw, new Map([["real", {}]]), 2);
    expect(clean.days).toHaveLength(1);
    expect(clean.days[0].activities.map((a) => a.title)).toEqual(["Real", "Stroll"]);
  });
});

import { stopForDay, stopStartDays } from "@/lib/itinerary";
import type { TripStopRow } from "@/lib/schemas";

describe("multi-stop days", () => {
  const stop = (id: string, position: number, days: number): TripStopRow => ({
    id, trip_id: "t", position, place_name: id, country_name: null, country_code: null, flag: null, lat: null, lng: null, days, budget: null,
  });
  const stops = [stop("rome", 1, 3), stop("paris", 0, 2), stop("venice", 2, 2)];

  it("lays stops out by position", () => {
    expect(stopStartDays(stops).map((s) => [s.stop.id, s.start, s.end])).toEqual([["paris", 0, 1], ["rome", 2, 4], ["venice", 5, 6]]);
  });
  it("finds the stop for a day", () => {
    expect(stopForDay(stops, 0)?.stop.id).toBe("paris");
    expect(stopForDay(stops, 4)?.stop.id).toBe("rome");
    expect(stopForDay(stops, 6)?.stop.id).toBe("venice");
    expect(stopForDay(stops, 7)).toBeNull();
  });
});

import { defaultTripTitle, tripPhase } from "@/lib/itinerary";

describe("saved trips", () => {
  it("names a trip from its countries and month", () => {
    const stops = [
      { country_name: "Switzerland", place_name: "Zurich", position: 0 },
      { country_name: "Switzerland", place_name: "Lucerne", position: 1 },
      { country_name: "France", place_name: "Paris", position: 2 },
      { country_name: "Italy", place_name: "Rome", position: 3 },
    ];
    expect(defaultTripTitle({ destination: "x", start_date: "2027-06-10" }, stops)).toBe("Switzerland, France & Italy · Jun 2027");
    expect(defaultTripTitle({ destination: "Lisbon, Portugal", start_date: null }, [])).toBe("Lisbon, Portugal");
  });
  it("knows whether a trip is upcoming, happening or past", () => {
    const today = new Date("2027-06-12T10:00:00Z");
    expect(tripPhase("2027-07-01", 5, today)).toBe("upcoming");
    expect(tripPhase("2027-06-10", 5, today)).toBe("in-progress");
    expect(tripPhase("2027-05-01", 5, today)).toBe("past");
    expect(tripPhase(null, 5, today)).toBeNull();
  });
});
