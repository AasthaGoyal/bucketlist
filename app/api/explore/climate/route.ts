import { NextResponse } from "next/server";
import { fetchDailyWeather, monthlyNormals, summarize, type MonthNormal } from "@/lib/climate";
import { unstable_cache } from "next/cache";
import { jsonError, requireUser } from "@/lib/api";

/**
 * GET ?lat=&lng=&busy=6,7 → climate summary. Open to guests (Explore works before sign-up).
 * Monthly normals are cached per ~10 km cell: in the DB for members, in the server cache for guests.
 */
export async function GET(req: Request) {
  const { supabase, user } = await requireUser();

  const sp = new URL(req.url).searchParams;
  const lat = Number(sp.get("lat"));
  const lng = Number(sp.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return jsonError("lat/lng required");
  const busy = (sp.get("busy") ?? "").split(",").filter(Boolean).map(Number).filter((m) => m >= 0 && m <= 11);

  const key = `${lat.toFixed(1)},${lng.toFixed(1)}`;
  let normals: MonthNormal[] | null = null;
  if (!user) {
    try {
      normals = await unstable_cache(async () => monthlyNormals(await fetchDailyWeather(lat, lng)), ["climate-normals", key], { revalidate: 60 * 60 * 24 * 30 })();
    } catch (err) {
      return jsonError((err as Error).message, 502);
    }
    return NextResponse.json(summarize(normals, lat, busy), { headers: { "Cache-Control": "private, max-age=86400" } });
  }
  const { data: cached } = await supabase.from("climate_cache").select("normals").eq("place_key", key).maybeSingle();
  if (cached?.normals) normals = cached.normals as MonthNormal[];

  if (!normals) {
    try {
      normals = monthlyNormals(await fetchDailyWeather(lat, lng));
    } catch (err) {
      return jsonError((err as Error).message, 502);
    }
    // best-effort cache write (ignore races / duplicates)
    await supabase.from("climate_cache").insert({ place_key: key, lat, lng, normals });
  }

  return NextResponse.json(summarize(normals, lat, busy), { headers: { "Cache-Control": "private, max-age=86400" } });
}
