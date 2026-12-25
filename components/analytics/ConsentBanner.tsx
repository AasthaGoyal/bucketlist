"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CONSENT_CHANGED_EVENT,
  CONSENT_OPEN_EVENT,
  consentState,
  googleConsent,
  saveConsent,
  type ConsentChoice,
} from "@/lib/consent";

type Gtag = (...args: unknown[]) => void;

/** Tell Google Analytics and Clarity, and let ConsentedScript load or hold its script. */
function applyConsent(choice: ConsentChoice) {
  const on = choice === "granted";
  (window as unknown as { gtag?: Gtag }).gtag?.("consent", "update", googleConsent(on));
  window.clarity?.("consentv2", { ad_Storage: "denied", analytics_Storage: on ? "granted" : "denied" });
  if (!on) {
    // Google Analytics cookies already set (e.g. accepted earlier, now declined): remove them
    const host = location.hostname.replace(/^www\./, "");
    for (const c of document.cookie.split(/;\s*/)) {
      const name = c.split("=")[0];
      if (name === "_ga" || name.startsWith("_ga_")) {
        for (const domain of ["", `; domain=.${host}`, `; domain=${location.hostname}`]) document.cookie = `${name}=; path=/; max-age=0${domain}`;
      }
    }
  }
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}

/**
 * The cookie banner, for visitors in Europe, the UK and Switzerland who haven't chosen yet (lib/consent.ts), and for
 * anyone who presses "Cookie settings" in the footer. Accept and Decline are the same size, as European guidance asks.
 */
export function ConsentBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (consentState(document.cookie, Intl.DateTimeFormat().resolvedOptions().timeZone) === "pending") setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);

  if (!open) return null;

  function choose(choice: ConsentChoice) {
    saveConsent(choice);
    applyConsent(choice);
    setOpen(false);
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-2xl border border-line bg-surface p-4 shadow-xl print:hidden signed-in:bottom-20 md:bottom-4 signed-in:md:bottom-4"
      style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <p className="text-sm">
        🍪 We&apos;d like to use cookies for Google Analytics and Microsoft Clarity, to see which pages help people plan
        their trips, and for our affiliate partner Travelpayouts. No ads, and we never see your name.{" "}
        <Link href="/privacy" className="underline">Privacy policy</Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => choose("denied")} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-surface-2">
          Decline
        </button>
        <button onClick={() => choose("granted")} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-surface-2">
          Accept
        </button>
      </div>
    </div>
  );
}

/** Footer link that opens the banner again, so anyone can change their choice. */
export function CookieSettingsButton() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))} className="hover:text-brand">
      Cookie settings
    </button>
  );
}
