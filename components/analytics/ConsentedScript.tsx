"use client";
import { useEffect, useRef } from "react";
import { CONSENT_CHANGED_EVENT, consentState } from "@/lib/consent";

/**
 * A third-party script that may set cookies: in the page HTML as an inert type="text/plain" tag (so its address is
 * still there for the partner's site check), and loaded only when consent allows (everyone outside Europe, and
 * European visitors who pressed Accept; see lib/consent.ts).
 */
export function ConsentedScript({ src, attrs = {} }: { src: string; attrs?: Record<string, string> }) {
  const loaded = useRef(false);
  useEffect(() => {
    function load() {
      if (loaded.current) return;
      if (consentState(document.cookie, Intl.DateTimeFormat().resolvedOptions().timeZone) !== "granted") return;
      loaded.current = true;
      const s = document.createElement("script");
      s.async = true;
      s.src = src;
      for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
      document.head.appendChild(s);
    }
    load();
    window.addEventListener(CONSENT_CHANGED_EVENT, load);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, load);
  }, [src, attrs]);
  return <script type="text/plain" data-consent-src={src} suppressHydrationWarning />;
}
