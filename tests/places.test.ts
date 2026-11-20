import { describe, expect, it } from "vitest";
import { rejectReason, toVetted, type RawPlace } from "@/lib/places";

const NOW = new Date("2026-11-16T00:00:00Z");
const base: RawPlace = {
  id: "p1",
  displayName: { text: "Café Fresco" },
  rating: 4.6,
  userRatingCount: 820,
  businessStatus: "OPERATIONAL",
  reviews: [{ publishTime: "2026-10-01T10:00:00Z", text: { text: "Great!" } }],
};

describe("freshness filter", () => {
  it("accepts a well-rated, open, recently reviewed place", () => {
    expect(rejectReason(base, NOW)).toBeNull();
  });
  it("rejects permanently or temporarily closed places", () => {
    expect(rejectReason({ ...base, businessStatus: "CLOSED_PERMANENTLY" }, NOW)).toBe("closed");
    expect(rejectReason({ ...base, businessStatus: "CLOSED_TEMPORARILY" }, NOW)).toBe("closed");
  });
  it("rejects low ratings and thin review counts", () => {
    expect(rejectReason({ ...base, rating: 3.9 }, NOW)).toBe("low_rating");
    expect(rejectReason({ ...base, userRatingCount: 12 }, NOW)).toBe("few_reviews");
  });
  it("rejects places whose newest review is over a year old", () => {
    expect(rejectReason({ ...base, reviews: [{ publishTime: "2025-06-01T00:00:00Z" }] }, NOW)).toBe("stale_reviews");
  });
  it("uses the newest review, not the first", () => {
    const p = { ...base, reviews: [{ publishTime: "2023-01-01T00:00:00Z" }, { publishTime: "2026-09-01T00:00:00Z" }] };
    expect(rejectReason(p, NOW)).toBeNull();
    expect(toVetted(p).latest_review_at).toBe("2026-09-01T00:00:00.000Z");
  });
});
