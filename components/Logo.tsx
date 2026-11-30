import Image from "next/image";
import clsx from "clsx";

/**
 * Bucketlist lockup: the round logo artwork + the wordmark "Bucket" (navy) "list" (sunshine with a
 * navy outline), like the full logo. `hero` shows the full artwork large.
 */
export function Logo({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const px = size === "lg" ? 72 : size === "sm" ? 34 : 44;
  const text = size === "lg" ? "text-4xl" : size === "sm" ? "text-xl" : "text-2xl";
  const stroke = size === "lg" ? 5 : 3.5;
  return (
    <span className={clsx("inline-flex items-center gap-2", className)} aria-label="Bucketlist">
      <Image src="/brand/bucketlist-logo-cutout-160.png" alt="" width={px} height={px} className="drop-shadow-[0_2px_3px_rgba(11,58,126,0.25)]" priority />
      <Wordmark className={text} stroke={stroke} />
    </span>
  );
}

/** The name on its own: "Bucket" navy + "list" sunshine with a navy outline. */
export function Wordmark({ className, stroke = 3.5 }: { className?: string; stroke?: number }) {
  return (
    <span className={clsx("font-black leading-none tracking-tight text-brand", className)} aria-hidden>
      Bucket
      <span className="text-sun" style={{ WebkitTextStroke: `${stroke}px var(--on-sun)`, paintOrder: "stroke fill" }}>
        list
      </span>
    </span>
  );
}

/** The full colourful logo artwork (background removed), big, gently floating in the sky. */
export function LogoArt({ className, priority, sizes = "(min-width: 768px) 500px, (min-width: 640px) 384px, 288px" }: { className?: string; priority?: boolean; sizes?: string }) {
  return (
    <Image
      src="/brand/bucketlist-logo-cutout-720.png"
      alt="Bucketlist: a globe ringed by world landmarks with a plane flying around it"
      width={720}
      height={720}
      priority={priority}
      fetchPriority={priority ? "high" : undefined}
      // how wide it's shown: without this, phones download the 1920px version
      sizes={sizes}
      className={clsx("h-auto w-full drop-shadow-[0_18px_24px_rgba(11,58,126,0.25)] motion-safe:animate-[float_6s_ease-in-out_infinite]", className)}
    />
  );
}
