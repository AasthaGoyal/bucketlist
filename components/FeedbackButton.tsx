"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MAX_MESSAGE, MOODS, type Mood } from "@/lib/feedback";

/** Floating "💬 Feedback" pill: one tap opens a small note card. Sits above the phone tab bar when signed in. */
export function FeedbackButton({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<Mood | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: people never see it
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  // Phones: hidden on the first screen (it covered the homepage's guide cards and Explore's search box), shown once
  // the visitor scrolls a little. Always shown from md up.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 200);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => {
      setOpen(false);
      setSent(false);
    }, 2000);
    return () => clearTimeout(t);
  }, [sent]);

  if (path?.startsWith("/share")) return null;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!mood) return setError("Pick how it's going.");
    if (!message.trim()) return setError("Write a few words first.");
    setBusy(true);
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mood, message, email: signedIn ? null : email, page: path, website }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      return setError(body?.error ?? "Couldn't send that just now. Please try again.");
    }
    setSent(true);
    setMood(null);
    setMessage("");
    setEmail("");
  }

  // Explore has its own trip bar pinned to the bottom: sit above it there.
  const onExplore = path?.startsWith("/explore");
  // Phones: above the tab bar (--tabbar-h, 0 when signed out) and, on Explore, above its trip bar too
  const bottom = onExplore ? "bottom-[calc(var(--dock)+4.5rem)] md:bottom-48" : "bottom-[calc(var(--dock)+1rem)] md:bottom-6";

  return (
    <div className={`fixed right-4 z-50 transition duration-200 flex flex-col items-end gap-2 print:hidden sm:right-6 ${bottom} ${scrolled || open ? "" : "pointer-events-none translate-y-4 opacity-0 md:pointer-events-auto md:translate-y-0 md:opacity-100"}`}>
      {open && (
        <div className="card w-[min(20rem,calc(100vw-2rem))] p-4 shadow-xl" role="dialog" aria-label="Send feedback">
          {sent ? (
            <p className="py-6 text-center font-semibold">Thanks! 🙏 I read every note.</p>
          ) : (
            <form onSubmit={send} noValidate className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <p className="font-display text-lg font-bold leading-tight">How&apos;s Bucketlist going?</p>
                <button type="button" onClick={() => setOpen(false)} className="text-muted hover:text-ink" aria-label="Close">✕</button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMood(m.id)}
                    aria-pressed={mood === m.id}
                    className={`flex flex-col items-center rounded-xl px-1 py-1.5 text-[11px] font-medium ring-1 transition ${
                      mood === m.id ? "bg-sun-tint ring-brand" : "ring-line hover:bg-surface-2"
                    }`}
                  >
                    <span className="text-xl" aria-hidden>{m.emoji}</span>
                    {m.label}
                  </button>
                ))}
              </div>
              <div>
                <label className="label" htmlFor="fb-message">What&apos;s confusing or missing?</label>
                <textarea
                  id="fb-message"
                  className="input min-h-24 resize-y"
                  maxLength={MAX_MESSAGE}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Anything helps, big or small"
                />
              </div>
              {!signedIn && (
                <div>
                  <label className="label" htmlFor="fb-email">Your email (only if you&apos;d like a reply)</label>
                  <input id="fb-email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              )}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                className="hidden"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
              {error && <p className="text-sm text-pin-ink">{error}</p>}
              <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Send"}</button>
            </form>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Feedback"
        // phones: a round 💬 button, so it takes a corner rather than half the width; the label from md up
        className="grid h-11 w-11 place-items-center rounded-full bg-white text-lg font-semibold text-ink shadow-lg ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-xl md:flex md:h-auto md:w-auto md:gap-1 md:px-4 md:py-2 md:text-sm"
      >
        <span aria-hidden>💬</span>
        <span className="hidden md:inline">Feedback</span>
      </button>
    </div>
  );
}
