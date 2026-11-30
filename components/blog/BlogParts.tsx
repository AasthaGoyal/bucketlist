import Link from "next/link";
import type { ReactNode } from "react";
import { AFFILIATE_DISCLOSURE, areaOf, enabledPartnerIds, guideCountry as partnerCountry, pickPartner, pickPartners, welcomePickup, type Partner } from "@/lib/affiliates";
import { guideCountry, planHref } from "@/lib/guide/guide-page";
import { AffiliateLink } from "@/components/affiliate/AffiliateLink";

/** Aastha's personal note. An empty one (a draft placeholder) shows as a dashed "to write" box, in previews only. */
export function MyTip({ children, title = "My tip" }: { children?: ReactNode; title?: string }) {
  const empty = !children || (Array.isArray(children) && children.every((c) => c == null || c === "" || c === false));
  if (empty) {
    return (
      <aside className="my-6 rounded-2xl border-2 border-dashed border-sun bg-sun-tint/60 p-4 text-sm text-muted">
        ✍️ <b>My tip placeholder</b>: add a personal tip here before publishing (blog:publish won&apos;t let it go live empty).
      </aside>
    );
  }
  return (
    <aside className="my-6 rounded-2xl bg-sun-tint p-5 ring-1 ring-sun/60">
      <p className="font-display text-lg font-bold text-brand">💡 {title} <span className="font-sans text-sm font-semibold text-muted">· Aastha</span></p>
      <div className="mt-1 space-y-2 [&>p]:m-0">{children}</div>
    </aside>
  );
}

/** "Plan this trip" box: the planner, pre-filled with the post's country. */
export function PlanTripBox({ country }: { country: string }) {
  const c = guideCountry(country);
  if (!c) return null;
  return (
    <aside className="my-8 flex flex-col gap-3 rounded-3xl bg-brand p-6 text-white sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-display text-2xl font-bold">Plan your {c.name} trip</p>
        <p className="text-white/85">Pick your places and dates: see costs, the best months and a day-by-day plan. Free, no sign-up to start.</p>
      </div>
      <Link href={planHref(c)} className="btn-cta shrink-0 px-6 py-3">Plan this trip →</Link>
    </aside>
  );
}

type Offer = { partner: Partner; ctx: { city?: string; country: string }; text: string };

/** The partner links this post can show: only partners that are switched on and have a page for this place. */
export function bookingOffers(country: string, city?: string): Offer[] {
  const c = guideCountry(country) ?? partnerCountry(country);
  if (!c) return [];
  const enabled = enabledPartnerIds();
  const area = areaOf(c.iso2);
  const place = city ?? c.gateway ?? c.highlights[0]?.name;
  const ctx = { city: place, country: c.name };
  const out: Offer[] = [];
  const [tours, moreTours] = pickPartners("tours", area, enabled, ctx);
  if (tours) out.push({ partner: tours, ctx, text: `🎟️ Tours & tickets in ${place} (${tours.label})` });
  if (moreTours) out.push({ partner: moreTours, ctx, text: `🎟️ More in ${place} on ${moreTours.label}` });
  const pass = pickPartner("passes", area, enabled, ctx);
  if (pass) out.push({ partner: pass, ctx, text: `🎫 ${place} attraction pass (${pass.label})` });
  const pickup = pickPartner("transfers", area, enabled, ctx);
  if (pickup) out.push({ partner: pickup, ctx, text: `🚕 Airport pickup in ${welcomePickup(ctx)?.city || place} (${pickup.label})` });
  const cars = pickPartner("cars", area, enabled, ctx);
  if (cars) out.push({ partner: cars, ctx, text: `🚗 Car hire in ${c.name} (${cars.label})` });
  const esim = pickPartner("esim", area, enabled, { country: c.name });
  if (esim) out.push({ partner: esim, ctx: { country: c.name }, text: `📶 ${c.name} eSIM (${esim.label})` });
  const insurance = pickPartner("insurance", area, enabled);
  if (insurance) out.push({ partner: insurance, ctx: { country: c.name }, text: `🛟 Travel insurance (${insurance.label})` });
  return out;
}

/** Affiliate block. Usable inside a post as <BookingLinks city="Kyoto" />; the article page adds one at the end. */
export function BookingLinks({ country, city, page, title }: { country: string; city?: string; page: string; title?: string }) {
  const offers = bookingOffers(country, city);
  if (!offers.length) return null;
  return (
    <aside className="my-8 rounded-2xl bg-surface p-5 ring-1 ring-line">
      <p className="font-display text-xl font-bold text-brand">🧳 {title ?? "Book this trip"}</p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
        {offers.map((o) => (
          <li key={o.partner.id}>
            <AffiliateLink partner={o.partner.id} ctx={o.ctx} page={page}>{o.text}</AffiliateLink>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function DisclosureLine() {
  return (
    <p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
      💛 {AFFILIATE_DISCLOSURE} <Link href="/disclosure" className="underline underline-offset-2 hover:text-brand">How this works</Link>
    </p>
  );
}
