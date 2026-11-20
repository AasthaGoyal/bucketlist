import clsx from "clsx";

/** Full-width sky band like the logo's background: blue gradient + drifting cartoon clouds. */
export function SkyHero({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("sky-hero relative left-1/2 -mt-6 w-screen -translate-x-1/2", className)}>
      <span className="cloud left-[6%] top-[14%] w-28" aria-hidden />
      <span className="cloud right-[10%] top-[8%] w-36 [animation-delay:-5s]" aria-hidden />
      <span className="cloud left-[42%] top-[70%] hidden w-24 opacity-70 md:block [animation-delay:-9s]" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">{children}</div>
    </section>
  );
}
