import Link from "next/link";
import { Logo } from "@/components/Logo";
import { CookieSettingsButton } from "@/components/analytics/ConsentBanner";
import { YOUTUBE_CHANNEL } from "@/lib/guide/videos";

/** Our social profiles. Add Instagram / Pinterest here once they exist. */
const SOCIALS = [{ name: "YouTube", href: YOUTUBE_CHANNEL.url, label: `${YOUTUBE_CHANNEL.name} on YouTube` }];

export function Footer({ blog = false }: { blog?: boolean }) {
  // phones: room for the tab bar and the floating Feedback button / plan bar, so the last links aren't hidden (globals.css)
  return (
    <footer className="border-t border-line bg-surface pb-[calc(var(--tabbar-h)+var(--float-room))] print:hidden md:pb-0">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:px-6">
        <Logo size="sm" />
        <p className="text-center">Dream it, plan it, go. Every place checked against this year&apos;s reviews.</p>
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <Link href="/guides" className="hover:text-brand">Travel guides</Link>
          <Link href="/videos" className="hover:text-brand">Videos</Link>
          {blog && <Link href="/blog" className="hover:text-brand">Blog</Link>}
          <Link href="/terms" className="hover:text-brand">Terms</Link>
          <Link href="/privacy" className="hover:text-brand">Privacy</Link>
          <Link href="/disclosure" className="hover:text-brand">Disclosure</Link>
          <CookieSettingsButton />
          {SOCIALS.map((s) => (
            <a key={s.name} href={s.href} target="_blank" rel="noopener me" aria-label={s.label} title={s.label} className="inline-flex items-center hover:text-brand">
              <YouTubeIcon />
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}

function YouTubeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
      <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
    </svg>
  );
}
