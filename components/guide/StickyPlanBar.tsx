"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Phones only: a slim "Plan this trip" bar once the hero's button (id `watch`) has scrolled out of view.
 * It sits bottom-left, beside the round Feedback button (bottom-right corner, so `right-20` leaves it room), and
 * above the signed-in tab bar (--dock in globals.css), the same as the Feedback button.
 */
export function StickyPlanBar({ href, watch }: { href: string; watch: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(watch);
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);
  return (
    <div
      data-sticky-plan
      aria-hidden={!show}
      className={`fixed bottom-[calc(var(--dock)+1rem)] left-4 right-20 z-40 mb-0 transition duration-200 md:hidden print:hidden ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <Link href={href} tabIndex={show ? 0 : -1} className="btn-cta flex w-full justify-center px-4 py-2 text-sm shadow-lg">
        Plan this trip →
      </Link>
    </div>
  );
}
