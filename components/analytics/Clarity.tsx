"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CLARITY_ID, clarityBlocked, clarityEnabled } from "@/lib/clarity";
import { isBotUserAgent } from "@/lib/bots";

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[] };
declare global {
  interface Window { clarity?: ClarityFn }
}

const MASK = "input, textarea, select, [contenteditable]";

/**
 * Microsoft Clarity (heatmaps and session replays). Loads only when NEXT_PUBLIC_CLARITY_ID is set, never for bots,
 * and never on /admin, /login, /signup or /account: landing there doesn't load it, and moving there stops it for
 * the rest of the visit. Everything people type is masked (data-clarity-mask on every form field).
 * No consent signal is sent, so for visitors from the EEA, UK and Switzerland Clarity runs without cookies.
 */
export function Clarity() {
  const path = usePathname() ?? "/";
  useEffect(() => {
    if (!clarityEnabled() || navigator.webdriver || isBotUserAgent(navigator.userAgent)) return;
    if (clarityBlocked(path)) {
      window.clarity?.("stop");
      return;
    }
    if (window.clarity) return; // already loaded (or stopped on a private page: stays stopped until a full reload)
    const mask = (root: ParentNode) => root.querySelectorAll(MASK).forEach((el) => el.setAttribute("data-clarity-mask", "True"));
    mask(document);
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => {
      if (n instanceof Element) {
        if (n.matches(MASK)) n.setAttribute("data-clarity-mask", "True");
        mask(n);
      }
    }))).observe(document.body, { childList: true, subtree: true });
    const c: ClarityFn = (...args) => { (c.q = c.q ?? []).push(args); };
    window.clarity = c;
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
    document.head.appendChild(s);
  }, [path]);
  return null;
}
