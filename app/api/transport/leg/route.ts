import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, loadProfile, requireUser } from "@/lib/api";
import type { Profile } from "@/lib/schemas";

const GUEST: Profile = { traveler_types: [], interests: [], pace: "balanced", budget_style: "mid" };
import { cached } from "@/lib/places-cache";
import { applyLive, legBetween, liveEligible, parseSbbDuration, sbbStationName, type LegPlace, type LiveJourney } from "@/lib/transport";

const Place = z.object({ name: z.string().min(1), lat: z.coerce.number(), lng: z.coerce.number(), iso2: z.string().length(2) });

/**
 * GET ?from=Lucerne&flat=47.05&flng=8.31&fiso=CH&to=Interlaken&tlat=46.69&tlng=7.86&tiso=CH
 * → { leg } with scenic + everyday options; live Swiss times when the leg touches Switzerland.
 */
export async function GET(req: Request) {
  const { supabase, user } = await requireUser(); // guests get the same journeys, without personal tweaks
  const sp = new URL(req.url).searchParams;
  const from = Place.safeParse({ name: sp.get("from"), lat: sp.get("flat"), lng: sp.get("flng"), iso2: (sp.get("fiso") ?? "").toUpperCase() });
  const to = Place.safeParse({ name: sp.get("to"), lat: sp.get("tlat"), lng: sp.get("tlng"), iso2: (sp.get("tiso") ?? "").toUpperCase() });
  if (!from.success || !to.success) return jsonError("from/to places required");

  const profile = user ? await loadProfile(supabase, user.id) : GUEST;
  let leg = legBetween(from.data, to.data, profile.interests, profile.traveler_types);

  if (liveEligible(from.data, to.data)) {
    const live = await cached(`rail:${sbbStationName(from.data.name)}>${sbbStationName(to.data.name)}`, () => fetchSwiss(from.data, to.data)).catch(() => null);
    leg = applyLive(leg, live);
  }
  return NextResponse.json({ leg }, { headers: { "Cache-Control": "private, max-age=3600" } });
}

type SbbConnection = {
  duration: string;
  transfers: number;
  from: { station: { coordinate: { x: number; y: number } } };
  to: { station: { coordinate: { x: number; y: number } } };
  sections: { journey?: { category?: string } | null }[];
};

/** Fastest of the next few connections (returns null if none). */
async function fetchSwiss(from: LegPlace, to: LegPlace): Promise<LiveJourney | null> {
  const url = new URL("https://transport.opendata.ch/v1/connections");
  url.searchParams.set("from", sbbStationName(from.name));
  url.searchParams.set("to", sbbStationName(to.name));
  url.searchParams.set("limit", "4");
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  const json = (await res.json()) as { connections?: SbbConnection[] };
  const conns = json.connections ?? [];
  if (!conns.length) return null;
  const best = conns.reduce((a, b) => (parseSbbDuration(a.duration) <= parseSbbDuration(b.duration) ? a : b));
  const categories = [...new Set(conns.flatMap((c) => c.sections.map((s) => s.journey?.category).filter((x): x is string => !!x)))];
  return {
    durationMin: parseSbbDuration(best.duration),
    changes: best.transfers,
    categories,
    // opendata.ch: x = latitude, y = longitude
    fromStation: { lat: best.from.station.coordinate.x, lng: best.from.station.coordinate.y },
    toStation: { lat: best.to.station.coordinate.x, lng: best.to.station.coordinate.y },
  };
}
