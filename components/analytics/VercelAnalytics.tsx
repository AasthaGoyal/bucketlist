"use client";
import { Analytics } from "@vercel/analytics/next";
import { dropAutomated } from "@/lib/bots";

/** Vercel Analytics without headless browsers, test tools and crawlers (they inflated page views). */
export function VercelAnalytics() {
  return <Analytics beforeSend={(e) => dropAutomated(e, navigator)} />;
}
