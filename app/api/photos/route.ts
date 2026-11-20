import { NextResponse } from "next/server";
import { photoFor } from "@/lib/photos";

/** GET ?title=Kyoto&title=Japan → { photo } (first title with a real photo). Public: used on the landing page too. */
export async function GET(req: Request) {
  const titles = new URL(req.url).searchParams.getAll("title").slice(0, 3).map((t) => t.slice(0, 120));
  if (!titles.length) return NextResponse.json({ error: "title required" }, { status: 400 });
  const photo = await photoFor(...titles);
  return NextResponse.json({ photo }, { headers: { "Cache-Control": "public, max-age=86400" } });
}
