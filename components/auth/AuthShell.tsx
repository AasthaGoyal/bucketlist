import Link from "next/link";
import { LogoArt, Wordmark } from "@/components/Logo";

/** Shared frame for the log-in / sign-up / verify / forgot screens: big logo, the name under it, then the page title. */
export function AuthShell({ emoji, title, subtitle, children, footer }: {
  emoji: string;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="mx-auto mt-4 w-full max-w-md sm:mt-8">
      <Link href="/" className="mx-auto flex w-fit flex-col items-center" aria-label="Bucketlist home">
        <LogoArt priority sizes="150px" className="!w-[130px] sm:!w-[150px]" />
        <Wordmark className="-mt-1 text-3xl sm:text-4xl" stroke={4} />
      </Link>
      <div className="mb-6 mt-5 text-center">
        <h1 className="font-display text-3xl font-bold">
          <span aria-hidden>{emoji}</span> {title}
        </h1>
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
