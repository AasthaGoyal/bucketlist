import { NextResponse, type NextRequest } from "next/server";
import { videoByShortSlug, youtubeLandingPath } from "@/lib/guide/videos";

/**
 * Short links for YouTube video descriptions: /yt/seoul → the Seoul page with
 * ?utm_source=youtube&utm_medium=video&utm_campaign=seoul. Built from lib/guide/videos.ts, so every new video gets
 * its own /yt/<city> link. 302 (not cached for good, so a link can be pointed elsewhere later), noindex, not in the sitemap.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const v = videoByShortSlug((await params).slug.toLowerCase());
  const res = v
    ? NextResponse.redirect(new URL(youtubeLandingPath(v), req.nextUrl.origin), 302)
    : NextResponse.redirect(new URL("/videos", req.nextUrl.origin), 302);
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
