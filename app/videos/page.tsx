import type { Metadata } from "next";
import Link from "next/link";
import { YOUTUBE_CHANNEL, allVideos, durationLabel, thumbnailUrl } from "@/lib/guide/videos";

const TITLE = "Travel Itinerary Videos";
const DESCRIPTION =
  "Short travel itinerary videos from Bucketlist Travellers on YouTube, each with a free day-by-day plan you can open and customise for your own trip.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/videos" },
  openGraph: { title: `${TITLE} | Bucketlist`, description: DESCRIPTION, url: "/videos", images: [{ url: "/opengraph-image", width: 1200, height: 630 }] },
};

/** Every video in lib/guide/videos.ts as a thumbnail card linking to its page (no YouTube player here, so it stays light). */
export default function VideosPage() {
  const videos = allVideos();
  return (
    <div className="space-y-8">
      <header className="mx-auto max-w-2xl space-y-3 text-center">
        <h1 className="font-display text-4xl font-bold text-brand sm:text-5xl">{TITLE}</h1>
        <p className="text-lg">Watch the route, then open the day-by-day plan and make it yours.</p>
        <a href={YOUTUBE_CHANNEL.url} target="_blank" rel="noopener me" className="btn-cta inline-flex px-5 py-2.5">
          ▶ {YOUTUBE_CHANNEL.name} on YouTube
        </a>
      </header>

      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => (
          <li key={v.id} className="card overflow-hidden">
            <Link href={v.page} className="group block">
              <div className="relative aspect-video bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail, lazy */}
                <img src={thumbnailUrl(v.id)} alt="" loading="lazy" className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100" />
                <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#ff0000] text-lg text-white shadow-lg" aria-hidden>▶</span>
                {durationLabel(v.duration) && (
                  <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">{durationLabel(v.duration)}</span>
                )}
              </div>
              <div className="space-y-1 p-4">
                <p className="font-semibold group-hover:text-brand">{v.title}</p>
                <p className="text-sm text-muted">{v.description}</p>
                <p className="text-sm font-semibold text-brand">Open the plan →</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
