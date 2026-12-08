import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { affiliateUrl, allowedProductUrl, contextFromQuery, partnerById } from "@/lib/affiliates";
import { RepeatFilter, isBotUserAgent, visitorKey } from "@/lib/bots";
import { SOURCE_COOKIE, parseSource } from "@/lib/traffic-source";

const repeats = new RepeatFilter();

/** Why a click isn't logged (bots, and repeat clicks within 5 s), or null to log it. The IP is only hashed in memory. */
async function skipReason(req: NextRequest, partner: string): Promise<"bot" | "repeat" | null> {
  if (isBotUserAgent(req.headers.get("user-agent"))) return "bot";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip");
  if (ip && repeats.isRepeat(await visitorKey(ip, partner))) return "repeat";
  return null;
}

/**
 * /api/out?p=booking&city=Kyoto&dest=Japan&in=2027-04-02&out=2027-04-05&page=/guides/japan
 * Logs the click (partner, page, destination, city: no personal data), then 302s to the partner.
 * Bot clicks and repeat clicks from the same visitor + partner within 5 s are not logged (still redirected).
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

  const skip = await skipReason(req, partner.id);
  if (!skip) try {
    const supabase = await createClient();
    const row: { partner: string; page: string | null; destination: string | null; city: string | null; source?: string } = {
      partner: partner.id, page, destination: ctx.country ?? null, city: ctx.city ?? ctx.to ?? null,
    };
    // source = "youtube" when the visit came from YouTube (session cookie from the middleware)
    const source = parseSource(req.cookies.get(SOURCE_COOKIE)?.value);
    let { error } = await supabase.from("affiliate_clicks").insert(source ? { ...row, source } : row);
    // before migration 013 there's no source column: still log the click without it
    if (error && source && /source/i.test(error.message)) ({ error } = await supabase.from("affiliate_clicks").insert(row));
    if (error) console.warn("[out] click not logged:", error.message);
  } catch (e) {
    console.warn("[out] click not logged:", (e as Error).message); // never block the redirect
  }

  const res = NextResponse.redirect(target, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
