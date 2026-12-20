/**
 * Bot and headless-browser detection, shared by /api/click (don't log bot clicks) and Vercel Analytics (don't count
 * headless page views). isbot knows the crawlers and tools; the extra pattern catches automated browsers
 * (HeadlessChrome, Playwright/Puppeteer defaults, Lighthouse) that some isbot versions treat as people.
 */
import { isbot } from "isbot";

const HEADLESS = /headless|lighthouse|playwright|puppeteer|phantomjs|selenium|webdriver|chrome-lighthouse/i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return true; // real browsers always send one
  return isbot(ua) || HEADLESS.test(ua);
}

/**
 * Repeat clicks within a few seconds count once (the caller picks the key; /api/click uses partner + page, never an
 * IP). Kept only in this server's memory, so on Vercel it catches most bursts, not all: the browser also skips
 * repeats, and the stats hide any that remain.
 */
export const REPEAT_WINDOW_MS = 5_000;

export class RepeatFilter {
  private seen = new Map<string, number>();
  constructor(private windowMs = REPEAT_WINDOW_MS, private max = 5_000) {}

  /** true if this key was seen within the window (and refreshes it). */
  isRepeat(key: string, now = Date.now()): boolean {
    const last = this.seen.get(key);
    this.seen.set(key, now);
    if (this.seen.size > this.max) {
      for (const [k, t] of this.seen) if (now - t > this.windowMs) this.seen.delete(k);
    }
    return last !== undefined && now - last < this.windowMs;
  }
}

/** For Vercel Analytics' beforeSend: drop page views from automated browsers. */
export function dropAutomated<E>(event: E, nav: { userAgent: string; webdriver?: boolean }): E | null {
  if (nav.webdriver || isBotUserAgent(nav.userAgent)) return null;
  return event;
}
