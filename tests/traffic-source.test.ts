import { describe, expect, it } from "vitest";
import { detectSource, parseSource, sourceFromDocumentCookie } from "@/lib/traffic-source";

const u = (s: string) => new URL(s, "https://www.mybucketlist.travel");

describe("traffic source", () => {
  it("utm_source=youtube", () => {
    expect(detectSource(u("/guides/south-korea?utm_source=youtube&utm_medium=video"), null)).toBe("youtube");
    expect(detectSource(u("/?utm_source=YouTube"), null)).toBe("youtube");
  });
  it("YouTube referrers", () => {
    for (const r of ["https://www.youtube.com/", "https://m.youtube.com/watch?v=x", "https://youtu.be/abc", "https://youtube.com/"]) {
      expect(detectSource(u("/"), r)).toBe("youtube");
    }
  });
  it("other visits", () => {
    expect(detectSource(u("/?utm_source=pinterest"), "https://www.google.com/")).toBeNull();
    expect(detectSource(u("/"), "https://notyoutube.com/")).toBeNull();
    expect(detectSource(u("/"), "not a url")).toBeNull();
    expect(detectSource(u("/"), null)).toBeNull();
  });
  it("only accepts values we set", () => {
    expect(parseSource("youtube")).toBe("youtube");
    expect(parseSource("<script>")).toBeNull();
    expect(sourceFromDocumentCookie("a=1; bl_src=youtube; b=2")).toBe("youtube");
    expect(sourceFromDocumentCookie("bl_src=evil")).toBeNull();
    expect(sourceFromDocumentCookie("")).toBeNull();
  });
});

describe("GA events carry traffic_source", () => {
  it("adds it to plan_started / itinerary_generated / affiliate_click only, and only from YouTube", async () => {
    const { track } = await import("@/lib/analytics");
    const calls: unknown[][] = [];
    const g = globalThis as unknown as { window?: unknown; document?: { cookie: string } };
    g.window = { gtag: (...a: unknown[]) => calls.push(a) };
    g.document = { cookie: "bl_src=youtube" };
    try {
      track("plan_started", { destinations: 1 });
      track("itinerary_generated", { days: 3 });
      track("affiliate_click", { partner: "klook", page: "/x" });
      track("signup_completed", { method: "email" });
      g.document.cookie = "";
      track("plan_started", { destinations: 1 });
      const p = calls.map((c) => [c[1], (c[2] as Record<string, unknown>).traffic_source]);
      expect(p).toEqual([
        ["plan_started", "youtube"],
        ["itinerary_generated", "youtube"],
        ["affiliate_click", "youtube"],
        ["signup_completed", undefined],
        ["plan_started", undefined],
      ]);
    } finally {
      delete g.window;
      delete g.document;
    }
  });
});
