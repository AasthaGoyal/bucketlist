import clsx from "clsx";

const COLORS = ["var(--pin)", "var(--brand)", "var(--sea)", "#c46a00", "#1b6fb8"];

/** A passport stamp. `ghost` = not yet visited (dashed outline). */
export function Stamp({ flag, name, index = 0, ghost, sub }: { flag: string; name: string; index?: number; ghost?: boolean; sub?: string }) {
  const color = ghost ? "var(--muted)" : COLORS[index % COLORS.length];
  const round = index % 3 !== 1;
  const tilt = [-6, 4, -2, 7, -4][index % 5];
  return (
    <div
      className={clsx(
        "grid shrink-0 place-items-center text-center",
        round ? "h-24 w-24 rounded-full" : "h-20 w-28 rounded-[10px]",
        ghost ? "border-2 border-dashed opacity-80" : "border-[3px] bg-white",
      )}
      style={{ borderColor: color, color, transform: `rotate(${tilt}deg)`, boxShadow: ghost ? undefined : `inset 0 0 0 3px #fff, inset 0 0 0 4.5px ${color}` }}
      title={ghost ? `${name}: on your bucket list` : `${name}: visited`}
    >
      <div className="leading-tight">
        <div className={clsx("text-2xl", ghost && "grayscale-[60%]")}>{flag}</div>
        <div className="mt-0.5 max-w-[84px] truncate px-1 text-[10px] font-black uppercase tracking-wider">{name}</div>
        {sub && <div className="text-[9px] font-semibold uppercase tracking-wider opacity-80">{sub}</div>}
      </div>
    </div>
  );
}
