import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isBotUserAgent } from "@/lib/bots";
import { clickRowFromQuery, recentClicks, repeatKey, type ClickRow } from "@/lib/click-log";
import { SOURCE_COOKIE, parseSource } from "@/lib/traffic-source";

/**
 * POST /api/click  body: {"q": "<the /api/out link's query string>"}, sent with navigator.sendBeacon when a person
 * clicks a partner link. Logs one row (partner, page, destination, city; no IP, no user id), except for:
 * bots, a repeat of the same partner + page within 5 s, and signed-in admins. Always answers 204.
 */
export async function POST(req: NextRequest) {
  const done = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (isBotUserAgent(req.headers.get("user-agent"))) return done;
  let query = "";
  try {
    const body = JSON.parse((await req.text()).slice(0, 4_000)) as { q?: unknown };
    if (typeof body.q === "string") query = body.q;
  } catch {
    return done;
  }
  const row = clickRowFromQuery(query);
  if (!row || recentClicks.isRepeat(repeatKey(row))) return done;
  try {
    const { supabase, user } = await getUser();
    if (user) {
      const { data: admin } = await supabase.rpc("is_admin");
      if (admin) return done; // our own testing doesn't count
    }
    const source = parseSource(req.cookies.get(SOURCE_COOKIE)?.value);
    const withSource: ClickRow & { source?: string } = source ? { ...row, source } : row;
    let { error } = await supabase.from("affiliate_clicks").insert(withSource);
    if (error && source && /source/i.test(error.message)) ({ error } = await supabase.from("affiliate_clicks").insert(row));
    if (error) console.warn("[click] not logged:", error.message);
  } catch (e) {
    console.warn("[click] not logged:", (e as Error).message);
  }
  return done;
}
