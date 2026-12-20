"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Phones only: a slim "Plan this trip" bar once the hero's button (id `watch`) has scrolled out of view.
 * It sits bottom-left, beside the Feedback button (which takes the bottom-right corner), and moves up
 * above the signed-in tab bar the same way the Feedback button does.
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
      className={`fixed bottom-4 left-4 right-36 z-40 mb-[env(safe-area-inset-bottom,0px)] transition duration-200 md:hidden print:hidden [body:has(nav[aria-label=Main])_&]:bottom-20 ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <Link href={href} tabIndex={show ? 0 : -1} className="btn-cta flex w-full justify-center px-4 py-2 text-sm shadow-lg">
        Plan this trip →
      </Link>
    </div>
  );
}
