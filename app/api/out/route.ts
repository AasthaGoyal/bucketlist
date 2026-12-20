import { NextResponse, type NextRequest } from "next/server";
import { affiliateUrl, allowedProductUrl, contextFromQuery, partnerById } from "@/lib/affiliates";

/**
 * /api/out?p=booking&city=Kyoto&dest=Japan&in=2027-04-02&out=2027-04-05&page=/guides/japan
 * Only redirects (302) to the partner. It logs nothing: crawlers and link scanners fetch this URL too, so a click is
 * counted only when a browser reports it (components/analytics/ClickBeacon.tsx → /api/click).
 * The partner URL is built here from the server-side template, so this can't be used to redirect anywhere else.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const partner = partnerById(q.get("p") ?? "");
  const ctx = contextFromQuery(q);
  // a ready-made product link (e.g. a Viator tour from the itinerary) wins over the search template
  const target = partner ? (allowedProductUrl(partner.id, q.get("u")) ?? affiliateUrl(partner.id, ctx)) : null;
  const rawPage = q.get("page") ?? "";
  const page = rawPage.startsWith("/") && !rawPage.startsWith("//") ? rawPage.slice(0, 200) : null;

  if (!partner || !target) {
    // partner switched off (or a bad link): back to where they came from
    return NextResponse.redirect(new URL(page ?? "/guides", req.nextUrl.origin), 302);
  }

  const res = NextResponse.redirect(target, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
