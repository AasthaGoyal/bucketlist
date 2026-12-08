import { YouTubeEmbed } from "@/components/guide/YouTubeEmbed";
import { videoJsonLd, type Video } from "@/lib/guide/videos";

/** A video from lib/guide/videos.ts: lite embed + VideoObject JSON-LD. Renders nothing without a video. */
export function VideoSection({ video, heading, note }: { video: Video | null; heading?: string; note?: string }) {
  if (!video) return null;
  return (
    <section aria-label={heading ?? "Watch the video"} className="space-y-2">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoJsonLd(video)).replace(/</g, "\\u003c") }} />
      {heading && <h2 className="font-display text-2xl font-bold text-brand sm:text-3xl">{heading}</h2>}
      <YouTubeEmbed id={video.id} title={video.title} />
      {note && <p className="text-sm text-muted">{note}</p>}
    </section>
  );
}
