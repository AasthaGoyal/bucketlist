"use client";
import { useState } from "react";
import { thumbnailUrl } from "@/lib/guide/videos";

/**
 * Click-to-load YouTube embed: shows only the video's thumbnail and a play button until tapped, so the page
 * doesn't load any YouTube script, player or cookie on page load (keeps Lighthouse fast). Renders nothing without a video ID.
 */
export function YouTubeEmbed({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  if (!id) return null;
  const vid = encodeURIComponent(id);
  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-black shadow-sm ring-1 ring-line">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" aria-label={`Play video: ${title}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail, lazy */}
          <img src={thumbnailUrl(id)} alt="" loading="lazy" className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100" />
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#ff0000] text-2xl text-white shadow-lg" aria-hidden>
            ▶
          </span>
        </button>
      )}
    </div>
  );
}
