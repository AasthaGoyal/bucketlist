import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReadOnlyDays } from "@/components/itinerary/ReadOnlyDays";
import type { ItineraryItemRow } from "@/lib/schemas";

const row = (i: number, title: string, category: string, est_cost: number | null): ItineraryItemRow => ({
  id: `i${i}`, trip_id: "t", day_index: 0, sort_order: i * 10, time_slot: "morning", title, emoji: "📍", category, place_id: `p${i}`,
  address: null, rating: 4.6, review_count: 100, est_cost, duration_min: 60, lat: null, lng: null, why_for_you: null, locked: false,
  created_at: "2026-12-22T00:00:00Z",
});

describe("PDF / shared trip page prices", () => {
  it("never shows a restaurant or an unknown price as Free; a known-free place still is", () => {
    const html = renderToStaticMarkup(
      createElement(ReadOnlyDays, {
        trip: { days: 1, start_date: null, currency: "NZD", day_themes: [], budget: 0 },
        items: [row(1, "Ljubljana Castle", "landmark", null), row(2, "Burek Olimpija", "food", null), row(3, "Tivoli Park", "nature", 0), row(4, "Odprta Kuhna", "food", 0)],
        stops: [],
      }),
    );
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toMatch(/Ljubljana Castle.*Price not available/);
    expect(text).toMatch(/Burek Olimpija.*Price not available/);
    expect(text).toMatch(/Tivoli Park.*Free/);
    expect(text).toMatch(/Odprta Kuhna.*Price not available/);
    expect(text.match(/Free(?! day)/g)).toHaveLength(1);
  });
});
