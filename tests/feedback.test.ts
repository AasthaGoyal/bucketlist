import { describe, expect, it } from "vitest";
import { checkFeedback } from "@/lib/feedback";

describe("feedback notes", () => {
  it("accepts a good note and cleans it", () => {
    expect(checkFeedback({ mood: "bug", message: "  Map won't load  ", page: "/trips/abc?x=1#top", email: " A@B.co " })).toEqual({
      ok: { mood: "bug", message: "Map won't load", page: "/trips/abc", email: "a@b.co" },
    });
  });

  it("rejects a missing mood, an empty or huge message, and a bad email", () => {
    expect(checkFeedback({ mood: "meh", message: "hi" })).toHaveProperty("error");
    expect(checkFeedback({ mood: "good", message: "   " })).toHaveProperty("error");
    expect(checkFeedback({ mood: "good", message: "x".repeat(2001) })).toHaveProperty("error");
    expect(checkFeedback({ mood: "good", message: "hi", email: "nope" })).toHaveProperty("error");
    expect(checkFeedback(null)).toHaveProperty("error");
  });

  it("quietly drops spam bots that fill the hidden field", () => {
    expect(checkFeedback({ mood: "good", message: "buy now", website: "spam.com" })).toBe("spam");
  });

  it("keeps only real paths, without the query", () => {
    const r = checkFeedback({ mood: "good", message: "hi", page: "https://evil.com" });
    expect("ok" in (r as object) && (r as { ok: { page: string | null } }).ok.page).toBeNull();
  });
});
