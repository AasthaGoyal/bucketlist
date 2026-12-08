import { describe, expect, it } from "vitest";
import { RepeatFilter, dropAutomated, isBotUserAgent, visitorKey } from "@/lib/bots";

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

describe("bot detection", () => {
  it("lets real browsers through", () => {
    expect(isBotUserAgent(CHROME)).toBe(false);
    expect(isBotUserAgent(IPHONE)).toBe(false);
  });
  it("catches crawlers, headless browsers, tools and empty user agents", () => {
    for (const ua of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      CHROME.replace("Chrome/", "HeadlessChrome/"),
      "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse",
      "curl/8.7.1",
      "node",
      "",
    ]) expect(isBotUserAgent(ua), ua).toBe(true);
    expect(isBotUserAgent(null)).toBe(true);
  });
});

describe("repeat clicks", () => {
  it("counts a second click within 5 s as a repeat, but not after", () => {
    const f = new RepeatFilter();
    expect(f.isRepeat("a", 0)).toBe(false);
    expect(f.isRepeat("a", 3_000)).toBe(true);
    expect(f.isRepeat("b", 3_000)).toBe(false);
    expect(f.isRepeat("a", 9_000)).toBe(false);
  });
  it("hashes the IP so it is never kept as-is", async () => {
    const k = await visitorKey("203.0.113.7", "booking");
    expect(k).not.toContain("203.0.113.7");
    expect(k).toBe(await visitorKey("203.0.113.7", "booking"));
    expect(k).not.toBe(await visitorKey("203.0.113.7", "viator"));
  });
});

describe("Vercel Analytics filter", () => {
  const ev = { type: "pageview" as const, url: "https://www.mybucketlist.travel/guides" };
  it("keeps real visits and drops automated ones", () => {
    expect(dropAutomated(ev, { userAgent: CHROME })).toEqual(ev);
    expect(dropAutomated(ev, { userAgent: CHROME, webdriver: true })).toBeNull();
    expect(dropAutomated(ev, { userAgent: CHROME.replace("Chrome/", "HeadlessChrome/") })).toBeNull();
  });
});
