import type { Metadata } from "next";
import Link from "next/link";
import { AFFILIATE_DISCLOSURE } from "@/lib/affiliates";

// Indexable (so it can be found) but deliberately not in the sitemap.
export const metadata: Metadata = {
  title: "Affiliate disclosure",
  description: "How Bucketlist earns money: some hotel, tour, train, eSIM and insurance links pay us a small commission at no extra cost to you. It never changes what we recommend.",
  alternates: { canonical: "/disclosure" },
};

export default function DisclosurePage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 leading-relaxed">
      <h1 className="font-display text-3xl font-bold text-brand">Affiliate disclosure</h1>
      <p className="text-lg">{AFFILIATE_DISCLOSURE}</p>
      <p>
        Bucketlist is free to use. To keep it that way, some links to hotels, tours and activities, train and ferry tickets, eSIMs and travel insurance are
        affiliate links. If you book through one, the partner pays us a small commission. You pay the same price as going to their site directly.
      </p>
      <p>
        These links never decide what we recommend. Itineraries are built from places that are open, well rated and reviewed this year, whether or not
        anyone pays us. Affiliate links are marked as sponsored for search engines and open in a new tab.
      </p>
      <p>
        When you click one, we count the click (which partner, which page and which destination) so we know which links are useful. We don&apos;t record
        who you are. See our <Link href="/privacy" className="font-semibold text-brand underline underline-offset-2">privacy policy</Link> for more.
      </p>
    </article>
  );
}
