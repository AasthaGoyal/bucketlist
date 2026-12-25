"use client";
import { useEffect } from "react";
import { SOURCE_COOKIE, detectSource, sourceFromDocumentCookie } from "@/lib/traffic-source";
import { consentState } from "@/lib/consent";

/**
 * Remembers a visit from YouTube for the browser session (see lib/traffic-source.ts). Done here rather than in the
 * middleware because cached public pages skip the middleware: running it cost about 170 ms per page.
 */
export function TrafficSourceCookie() {
  useEffect(() => {
    if (sourceFromDocumentCookie(document.cookie)) return;
    // European visitors: only after they accept cookies (lib/consent.ts)
    if (consentState(document.cookie, Intl.DateTimeFormat().resolvedOptions().timeZone) !== "granted") return;
    const source = detectSource(new URL(location.href), document.referrer);
    if (source) document.cookie = `${SOURCE_COOKIE}=${source}; path=/; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  }, []);
  return null;
}
