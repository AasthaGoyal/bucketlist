"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";

/** Home · Dream · Explore · Trips (+ "You" in the avatar menu). Dream is the bucket-list map. */
const LINKS = [
  { href: "/home", label: "Home", emoji: "🏠", match: ["/home"] },
  { href: "/map", label: "Dream", emoji: "🗺️", match: ["/map"] },
  { href: "/explore", label: "Explore", emoji: "🧭", match: ["/explore"] },
  { href: "/trips", label: "Trips", emoji: "🧳", match: ["/trips"] },
  { href: "/blog", label: "Blog", emoji: "✍️", match: ["/blog"] },
];

export function initials(name: string | null | undefined, email: string | null | undefined) {
  const src = (name || email?.split("@")[0] || "?").trim();
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function Nav({ name, email, blog = false }: { name: string | null; email: string | null; blog?: boolean }) {
  // the Blog tab appears once the first post is published
  const links = blog ? LINKS : LINKS.filter((l) => l.href !== "/blog");
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const isActive = (m: string[]) => m.some((p) => path === p || path.startsWith(`${p}/`));

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (menu.current && !menu.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  useEffect(() => setOpen(false), [path]);

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const youActive = path.startsWith("/account") || path.startsWith("/onboarding");

  return (
    <>
      <header className="sticky top-[env(safe-area-inset-top,0px)] z-40 border-b border-line bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link href="/home" aria-label="Bucketlist home">
            <Logo size="md" />
          </Link>

          {/* sections: top bar on larger screens */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.match) ? "page" : undefined}
                className={clsx(
                  "rounded-full px-4 py-1.5 text-sm font-semibold transition",
                  isActive(l.match) ? "bg-brand text-on-brand" : "text-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          {/* You */}
          <div ref={menu} className="relative">
            <button
              onClick={() => setOpen((o) => !o)}
              className={clsx(
                "grid h-9 w-9 place-items-center rounded-full bg-sun text-sm font-bold text-on-sun ring-offset-2 ring-offset-bg transition hover:brightness-105",
                (open || youActive) && "ring-2 ring-brand",
              )}
              aria-label="You: account menu"
              aria-expanded={open}
              title={email ?? "Account"}
            >
              {name || email ? initials(name, email) : null /* filled in once the session is read */}
            </button>
            {open && (
              <div className="absolute right-0 top-11 w-60 overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
                <div className="border-b border-line px-4 py-3">
                  <p className="truncate font-semibold">{name || "Traveler"}</p>
                  <p className="truncate text-xs text-muted">{email}</p>
                  <p className="mt-1 text-xs font-medium text-sea">● Signed in</p>
                </div>
                <Link href="/account" className="block px-4 py-2.5 text-sm hover:bg-surface-2">👤 My account</Link>
                <Link href="/onboarding" className="block px-4 py-2.5 text-sm hover:bg-surface-2">✨ My travel vibe</Link>
                <button onClick={signOut} className="block w-full border-t border-line px-4 py-2.5 text-left text-sm hover:bg-surface-2">↩ Sign out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* sections: bottom tab bar on phones: one row, 4rem tall (= --tabbar-h in globals.css, which everything pinned
          to the bottom sits above) */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur md:hidden print:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className={clsx("mx-auto grid h-16 max-w-md", links.length > 4 ? "grid-cols-5" : "grid-cols-4")}>
          {links.map((l) => {
            const on = isActive(l.match);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={clsx("flex min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold", on ? "text-brand" : "text-muted")}
              >
                <span className={clsx("grid h-7 w-11 place-items-center rounded-full text-base transition", on && "bg-brand/10")}>{l.emoji}</span>
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
