import { NextResponse } from "next/server";
import { loadProfile, requireUser } from "@/lib/api";
import type { Profile } from "@/lib/schemas";

const GUEST: Profile = { traveler_types: [], interests: [], pace: "balanced", budget_style: "mid" };
import { DISCLOSURE, destinations, matchDestination, rankForVibe, searchExperiences, viatorEnabled } from "@/lib/viator";

/**
 * GET ?name=Lucerne&lat=47.05&lng=8.31&currency=NZD&limit=8
 * → { destination, experiences, disclosure }. Always 200 with an empty list when Viator isn't set up or is down.
 */
export async function GET(req: Request) {
  const { supabase, user } = await requireUser();
  if (!viatorEnabled()) return NextResponse.json({ experiences: [], enabled: false });

  const sp = new URL(req.url).searchParams;
  const name = (sp.get("name") ?? "").slice(0, 80);
  const lat = sp.get("lat") ? Number(sp.get("lat")) : null;
  const lng = sp.get("lng") ? Number(sp.get("lng")) : null;
  const currency = (sp.get("currency") ?? "USD").toUpperCase().slice(0, 3);
  const limit = Math.min(12, Math.max(1, Number(sp.get("limit") ?? 8)));
  if (!name && (lat == null || lng == null)) return NextResponse.json({ experiences: [] });

  try {
    const dest = matchDestination(name, lat, lng, await destinations());
    if (!dest) return NextResponse.json({ experiences: [] });
    const [profile, list] = await Promise.all([user ? loadProfile(supabase, user.id) : Promise.resolve(GUEST), searchExperiences(dest.destinationId, currency)]);
    return NextResponse.json(
      { destination: { id: dest.destinationId, name: dest.name }, experiences: rankForVibe(list, profile).slice(0, limit), disclosure: DISCLOSURE },
      { headers: { "Cache-Control": "private, max-age=3600" } },
    );
  } catch (err) {
    console.warn("[viator]", (err as Error).message);
    return NextResponse.json({ experiences: [] });
  }
}
