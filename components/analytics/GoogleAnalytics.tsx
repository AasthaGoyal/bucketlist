"use client";
import Script from "next/script";
import { useEffect } from "react";
import { affiliateClickParams, track, type AnalyticsEvent } from "@/lib/analytics";

const CLICK_EVENTS = new Set<AnalyticsEvent>(["pin_saved"]);

/**
 * Loads gtag.js after the page is idle, so it never slows the first paint (the gtag queue itself is
 * set up by an inline script in the root layout). One click listener covers every partner link
 * (/api/out → affiliate_click) and data-event buttons (pin_saved), in server and client components alike.
 */
export function GoogleAnalytics({ id }: { id: string }) {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const el = (e.target as Element | null)?.closest?.("a, button");
      if (!el) return;
      const named = el.getAttribute("data-event") as AnalyticsEvent | null;
      if (named && CLICK_EVENTS.has(named)) track(named, { page: window.location.pathname });
      const href = el.getAttribute("href");
      const aff = href ? affiliateClickParams(href) : null;
      if (aff) track("affiliate_click", aff);
    }
    // capture phase: runs even if the link's own handler stops the event
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="lazyOnload" />;
}
