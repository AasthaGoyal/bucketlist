import Link from "next/link";
import { Logo } from "@/components/Logo";

export function Footer({ signedIn, blog = false }: { signedIn: boolean; blog?: boolean }) {
  return (
    <footer className={signedIn ? "border-t border-line bg-surface pb-24 md:pb-0 print:hidden" : "border-t border-line bg-surface print:hidden"}>
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:px-6">
        <Logo size="sm" />
        <p className="text-center">Dream it, plan it, go. Every place checked against this year&apos;s reviews.</p>
        <nav className="flex gap-4">
          <Link href="/guides" className="hover:text-brand">Travel guides</Link>
          {blog && <Link href="/blog" className="hover:text-brand">Blog</Link>}
          <Link href="/terms" className="hover:text-brand">Terms</Link>
          <Link href="/privacy" className="hover:text-brand">Privacy</Link>
          <Link href="/disclosure" className="hover:text-brand">Disclosure</Link>
        </nav>
      </div>
    </footer>
  );
}
