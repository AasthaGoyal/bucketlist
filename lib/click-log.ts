/**
 * Partner-click logging (20 Dec 2026 report, Task 5). /api/out only redirects; the browser reports a real click
 * separately with navigator.sendBeacon → /api/click, so crawlers and link scanners that fetch /api/out are never counted.
 */
import { affiliateUrl, allowedProductUrl, contextFromQuery, partnerById } from "@/lib/affiliates";
import { RepeatFilter } from "@/lib/bots";

/** When /api/out stopped logging and the browser beacon took over. Clicks before this include bots. */
export const CLICKS_LIVE_FROM = "2026-12-21T10:21:00+13:00";

export type ClickRow = { partner: string; page: string | null; destination: string | null; city: string | null };

/** The row for an /api/out link's query string, or null if it isn't a working partner link. No personal data. */
export function clickRowFromQuery(query: string): ClickRow | null {
  const q = new URLSearchParams(query.replace(/^[^?]*\?/, ""));
  const partner = partnerById(q.get("p") ?? "");
  if (!partner) return null;
  const ctx = contextFromQuery(q);
  const target = allowedProductUrl(partner.id, q.get("u")) ?? affiliateUrl(partner.id, ctx);
  if (!target) return null; // partner switched off: /api/out sends these back to the page, not to a partner
  const raw = q.get("page") ?? "";
  const page = raw.startsWith("/") && !raw.startsWith("//") ? raw.slice(0, 200) : null;
  return { partner: partner.id, page, destination: ctx.country ?? null, city: ctx.city ?? ctx.to ?? null };
}

/** Same partner and page within 5 s counts once. The key is only partner + page: no IP or visitor id. */
export const recentClicks = new RepeatFilter();
export const repeatKey = (row: ClickRow) => `${row.partner}|${row.page ?? ""}`;
