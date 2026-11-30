import clsx from "clsx";

/** Photo postcard: white border, handwritten caption, little stamp corner. Children = the details below. */
export function Postcard({
  img,
  srcSet,
  sizes = "(min-width: 768px) 360px, 90vw",
  alt,
  caption,
  stamp,
  className,
  children,
}: {
  img: string | null;
  /** Optional widths for img, so phones download a phone-sized photo. */
  srcSet?: string;
  sizes?: string;
  alt: string;
  caption: string;
  stamp?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <article className={clsx("postcard flex flex-col", className)}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[8px] bg-surface-2">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} srcSet={srcSet} sizes={srcSet ? sizes : undefined} alt={alt} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-5xl" aria-hidden>{stamp ?? "🌍"}</div>
        )}
        {stamp && (
          <span className="absolute right-2 top-2 grid h-10 w-9 place-items-center rounded-[4px] border-2 border-dashed border-white/90 bg-white/85 text-lg shadow-sm" aria-hidden>
            {stamp}
          </span>
        )}
      </div>
      <p className="mt-2 px-1 font-[family-name:var(--font-hand)] text-[22px] font-bold leading-tight text-brand">{caption}</p>
      {children && <div className="flex flex-1 flex-col px-1">{children}</div>}
    </article>
  );
}
