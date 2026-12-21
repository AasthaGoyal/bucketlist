import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// the database: count inserts, never touch the real one
const inserts: unknown[] = [];
let signedIn: { admin: boolean } | null = null;
vi.mock("@/lib/supabase/server", () => ({
  getUser: async () => ({
    user: signedIn ? { id: "u1" } : null,
    supabase: {
      rpc: async () => ({ data: signedIn?.admin ?? false, error: null }),
      from: () => ({ insert: async (row: unknown) => (inserts.push(row), { error: null }) }),
    },
  }),
  createClient: async () => { throw new Error("/api/out must not touch the database"); },
}));

const CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const LINK = "/api/out?p=klook&city=Hanoi&dest=Vietnam&page=%2Fguides%2Fvietnam";

beforeEach(() => {
  vi.stubEnv("AFFILIATE_KLOOK_URL", "https://example.com/search?q={query}");
  inserts.length = 0;
  signedIn = null;
});

async function click(q: string, ua = CHROME) {
  const { POST } = await import("@/app/api/click/route");
  const { recentClicks } = await import("@/lib/click-log");
  return { res: await POST(new NextRequest("https://www.mybucketlist.travel/api/click", { method: "POST", headers: { "user-agent": ua }, body: JSON.stringify({ q }) })), recentClicks };
}

describe("partner click logging", () => {
  it("/api/out only redirects and logs nothing (curl included)", async () => {
    const { GET } = await import("@/app/api/out/route");
    const res = await GET(new NextRequest(`https://www.mybucketlist.travel${LINK}`, { headers: { "user-agent": "curl/8.7.1" } }));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("example.com");
    expect(inserts).toHaveLength(0);
  });

  it("a real click adds exactly one row, with no IP or user", async () => {
    const { res } = await click(LINK.slice(LINK.indexOf("?")));
    expect(res.status).toBe(204);
    expect(inserts).toEqual([{ partner: "klook", page: "/guides/vietnam", destination: "Vietnam", city: "Hanoi" }]);
  });

  it("skips repeats of the same partner and page within 5 seconds", async () => {
    const q = "?p=klook&city=Hoi+An&dest=Vietnam&page=%2Fguides%2Fvietnam%2F7-day-itinerary";
    await click(q);
    await click(q);
    expect(inserts).toHaveLength(1);
  });

  it("skips bots, signed-in admins and links that aren't partner links", async () => {
    await click("?p=klook&page=%2Fa", "curl/8.7.1");
    await click("?p=klook&page=%2Fb", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
    await click("?p=nobody&page=%2Fc");
    signedIn = { admin: true };
    await click("?p=klook&page=%2Fd");
    expect(inserts).toHaveLength(0);
    signedIn = { admin: false };
    await click("?p=klook&page=%2Fe");
    expect(inserts).toHaveLength(1);
  });
});

describe("Microsoft Clarity", () => {
  it("is off without a valid project id", async () => {
    const { clarityId } = await import("@/lib/clarity");
    vi.stubEnv("CLARITY_ID", "");
    expect(clarityId()).toBeNull();
    vi.stubEnv("CLARITY_ID", "abc def");
    expect(clarityId()).toBeNull();
    vi.stubEnv("CLARITY_ID", " k8x2m4p9qz ");
    expect(clarityId()).toBe("k8x2m4p9qz");
  });
  it("never runs on the admin, sign-in, sign-up or account pages", async () => {
    const { clarityBlocked } = await import("@/lib/clarity");
    for (const p of ["/admin", "/admin/clicks", "/login", "/signup", "/account", "/account/delete"]) expect(clarityBlocked(p), p).toBe(true);
    for (const p of ["/", "/guides/japan", "/explore", "/accounting-tips", "/administrator"]) expect(clarityBlocked(p), p).toBe(false);
  });
});
