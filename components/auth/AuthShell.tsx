import Link from "next/link";
import { Logo } from "@/components/Logo";

/** Shared frame for the log-in / sign-up / verify / forgot screens. */
export function AuthShell({ emoji, title, subtitle, children, footer }: {
  emoji: string;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="mx-auto mt-10 w-full max-w-md sm:mt-16">
      <Link href="/" className="mb-6 flex justify-center">
        <Logo size="md" />
      </Link>
      <div className="mb-6 text-center">
        <div className="text-4xl">{emoji}</div>
        <h1 className="mt-3 font-display text-3xl font-bold">{title}</h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
      </div>
      <div className="card p-6">{children}</div>
      {footer && <div className="mt-4 text-center text-sm text-muted">{footer}</div>}
    </div>
  );
}

export function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1 text-xs text-pin-ink">{msg}</p> : null;
}
