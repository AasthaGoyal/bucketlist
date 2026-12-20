"use client";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { dropAutomated } from "@/lib/bots";

/**
 * Vercel Analytics and Speed Insights, without headless browsers, test tools and crawlers (they inflated page
 * views). Speed Insights is free on Hobby (10,000 events per rolling 30 days; at the cap it pauses, no charge).
 */
export function VercelAnalytics() {
  return (
    <>
      <Analytics beforeSend={(e) => dropAutomated(e, navigator)} />
      <SpeedInsights beforeSend={(e) => dropAutomated(e, navigator)} />
    </>
  );
}
