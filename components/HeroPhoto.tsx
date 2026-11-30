import { HERO_SIZES, PHONE_MEDIA, heroSrcSets, inspoSrcSet } from "@/lib/inspiration";

/**
 * The top photo on guide, itinerary and blog pages. With a guide country id it serves a shorter 2:1 crop at
 * phone sizes (the frame must be `aspect-[2/1] sm:aspect-…`) and the 16:9 crop on bigger screens.
 */
export function HeroPhoto({ src, alt, guideId }: { src: string; alt: string; guideId?: string | null }) {
  const sets = guideId ? heroSrcSets(guideId) : null;
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      srcSet={sets ? sets.wide : guideId ? inspoSrcSet(guideId, { hero: true }) : undefined}
      alt={alt}
      sizes={HERO_SIZES}
      fetchPriority="high"
      decoding="async"
      className="h-full w-full object-cover"
    />
  );
  if (!sets) return img;
  return (
    <picture className="block h-full w-full">
      <source media={PHONE_MEDIA} srcSet={sets.phone} sizes="100vw" />
      {img}
    </picture>
  );
}
