/**
 * Every YouTube video on the site, in one place. Adding a video = adding one entry here:
 * - the page at `page` shows it near the top (with VideoObject JSON-LD), automatically
 * - its country guide shows it ("Watch <label>")
 * - it appears on /videos
 * - /yt/<short> redirects to its page with YouTube UTM tags (for the video description)
 * Take id, title, publishedAt and duration from YouTube itself, never guess them.
 */

export const YOUTUBE_CHANNEL = {
  name: "Bucketlist Travellers",
  id: "UC9La6lpEfZboLKVfCDERrSA",
  url: "https://www.youtube.com/@bucketlisttravellers-z8l",
} as const;

export type Video = {
  /** YouTube video ID (the part after watch?v=) */
  id: string;
  /** the title as it is on YouTube */
  title: string;
  /** one or two sentences for the VideoObject description and the /videos card */
  description: string;
  /** path of the related page on this site */
  page: string;
  /** guide id, e.g. "south-korea" (the country guide shows the video too) */
  countryId: string;
  city: string;
  /** used in "Watch <label>" on the country guide */
  label: string;
  /** upload date, ISO 8601 with time zone (from YouTube) */
  publishedAt: string;
  /** ISO 8601 duration from YouTube, e.g. PT2M55S */
  duration: string;
};

export const VIDEOS: Video[] = [
  {
    id: "2wR8dEvgFEo",
    title: "3 Days in Seoul Itinerary (The Route That Never Backtracks)",
    description:
      "A 3-day Seoul route that never crosses the city twice: old Seoul's palaces and hanok lanes, then the centre and Namsan, then the young west side and the Han River.",
    page: "/guides/south-korea/seoul-3-day-itinerary",
    countryId: "south-korea",
    city: "Seoul",
    label: "the 3-day Seoul route",
    publishedAt: "2026-12-08T06:21:19Z",
    duration: "PT2M55S",
  },
  {
    id: "10Io8cFhGK8",
    title: "Tokyo in 3 Days: Do It in THIS Order (Cherry Blossom Tips) 🇯🇵",
    description:
      "A 3-day Tokyo route with one side of the city per day: Asakusa, Ueno and Akihabara, then Meiji Jingu, Harajuku and Shibuya Sky at sunset, then Tsukiji, teamLab, Ginza and Tokyo Tower.",
    page: "/guides/japan/tokyo-3-day-itinerary",
    countryId: "japan",
    city: "Tokyo",
    label: "the 3-day Tokyo route",
    publishedAt: "2026-12-10T22:00:24Z",
    duration: "PT8M4S",
  },
];

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Short link slug for the video description: /yt/seoul. A second video for the same city gets -2, -3… */
export function shortSlug(v: Video, all: Video[] = VIDEOS): string {
  const base = slugify(v.city);
  const same = all.filter((x) => slugify(x.city) === base);
  const n = same.indexOf(v);
  return n <= 0 ? base : `${base}-${n + 1}`;
}

export const shortPath = (v: Video) => `/yt/${shortSlug(v)}`;
export const videoByShortSlug = (slug: string) => VIDEOS.find((v) => shortSlug(v) === slug) ?? null;
export const videoForPage = (path: string) => VIDEOS.find((v) => v.page === path) ?? null;
export const videosForCountry = (countryId: string) => VIDEOS.filter((v) => v.countryId === countryId);
/** newest first */
export const allVideos = () => [...VIDEOS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

export const watchUrl = (v: Pick<Video, "id">) => `https://www.youtube.com/watch?v=${v.id}`;
export const embedUrl = (v: Pick<Video, "id">) => `https://www.youtube.com/embed/${v.id}`;
export const thumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;

/** "PT2M55S" → "2:55", "PT1H2M3S" → "1:02:03" */
export function durationLabel(iso: string): string {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return "";
  const [h, min, s] = [Number(m[1] ?? 0), Number(m[2] ?? 0), Number(m[3] ?? 0)];
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(min)}:${pad(s)}` : `${min}:${pad(s)}`;
}

/** schema.org VideoObject for Google's video rich results; every value comes from the entry above. */
export function videoJsonLd(v: Video) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: v.description,
    thumbnailUrl: [thumbnailUrl(v.id)],
    uploadDate: v.publishedAt,
    duration: v.duration,
    embedUrl: embedUrl(v),
    contentUrl: watchUrl(v),
  };
}

/** UTM-tagged landing URL that /yt/<short> redirects to. */
export function youtubeLandingPath(v: Video): string {
  const q = new URLSearchParams({ utm_source: "youtube", utm_medium: "video", utm_campaign: shortSlug(v) });
  return `${v.page}?${q}`;
}
