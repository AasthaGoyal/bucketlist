"use client";
import { useEffect } from "react";

/**
 * Reports a real click on any partner link (an /api/out link) with navigator.sendBeacon, which still arrives
 * when the link opens a new tab. Left and middle clicks count; automated browsers and double-clicks don't.
 */
export function ClickBeacon() {
  useEffect(() => {
    const last = new Map<string, number>();
    function onClick(e: MouseEvent) {
      if (e.type === "auxclick" && e.button !== 1) return; // middle click only
      const a = (e.target as Element | null)?.closest?.("a[href]");
      const href = a?.getAttribute("href") ?? "";
      if (!href.startsWith("/api/out?") || navigator.webdriver || !navigator.sendBeacon) return;
      const now = Date.now();
      if (now - (last.get(href) ?? -Infinity) < 5_000) return;
      last.set(href, now);
      navigator.sendBeacon("/api/click", new Blob([JSON.stringify({ q: href.slice(href.indexOf("?")) })], { type: "application/json" }));
    }
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, []);
  return null;
}
