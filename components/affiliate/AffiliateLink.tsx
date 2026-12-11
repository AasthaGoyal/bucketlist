import Link from "next/link";
import { AFFILIATE_DISCLOSURE, AFFILIATE_LINK_PROPS, outHref, outHrefForUrl, type LinkContext } from "@/lib/affiliates";

/**
 * A partner link: always through /api/out, always rel="sponsored nofollow noopener" + new tab. Works in server and client components.
 * `url`: a ready-made partner link (only allowed hosts, see PRODUCT_HOSTS in lib/affiliates.ts) instead of the search template.
 */
export function AffiliateLink({ partner, ctx, page, url, children, className }: {
  partner: string;
  ctx: LinkContext;
  page: string;
  url?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={url ? outHrefForUrl(partner, url, page, ctx) : outHref(partner, ctx, page)}
      {...AFFILIATE_LINK_PROPS}
      className={className ?? "inline-flex items-center gap-1 text-sm font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"}
    >
      {children}
    </a>
  );
}

/** One short line near the first partner link on a page. */
export function AffiliateDisclosure({ className }: { className?: string }) {
  return (
    <p className={className ?? "text-xs text-muted"}>
      💛 {AFFILIATE_DISCLOSURE}{" "}
      <Link href="/disclosure" className="underline underline-offset-2 hover:text-brand">How this works</Link>
    </p>
  );
}
