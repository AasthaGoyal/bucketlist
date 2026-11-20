import { NextResponse } from "next/server";
import { textSearch } from "@/lib/places";
import { errorResponse, jsonError, requireUser } from "@/lib/api";

/** Lightweight place lookup for adding bucket-list places. */
export async function GET(req: Request) {
  const { user } = await requireUser();
  if (!user) return jsonError("Not signed in", 401);
  const q = new URL(req.url).searchParams.get("q")?.trim();
  if (!q || q.length < 2) return NextResponse.json({ results: [] });
  try {
    const places = await textSearch(q, 6);
    return NextResponse.json({
      results: places.map((p) => ({
        place_id: p.id,
        name: p.displayName?.text ?? q,
        address: p.formattedAddress ?? "",
        lat: p.location?.latitude ?? null,
        lng: p.location?.longitude ?? null,
        rating: p.rating ?? null,
      })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
