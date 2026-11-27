import { ImageResponse } from "next/og";
import { STAMP_COLORS, STAMP_TILTS, type Passport, passportHeadline } from "./passport";

export const PASSPORT_SIZES = {
  story: { width: 1080, height: 1920, max: 20, cols: 4 },
  square: { width: 1080, height: 1080, max: 12, cols: 6 },
} as const;

const NAVY = "#0b3a7e";
const INK = "#0e2240";
const MUTED = "#4f5f75";
const SUN = "#fdc520";

/** Fraunces Bold for the headline; the image still renders with the default font if this fails. */
export async function displayFont(): Promise<ArrayBuffer | null> {
  try {
    // An old browser user agent makes Google Fonts serve TTF, which the image renderer can read.
    const css = await fetch("https://fonts.googleapis.com/css2?family=Fraunces:wght@700", {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 6.1) AppleWebKit/534.30 (KHTML, like Gecko) Safari/534.30" },
      cache: "force-cache",
    }).then((r) => r.text());
    // Google lists several subsets; we need the plain Latin one (it comes last, after vietnamese and latin-ext).
    const latin = css.split("/* latin */")[1] ?? css;
    const url = latin.match(/src:\s*url\(([^)]+)\)/)?.[1];
    if (!url) return null;
    return await fetch(url, { cache: "force-cache" }).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

export type PassportFormat = keyof typeof PASSPORT_SIZES;

/** Draws the passport PNG. `origin` is the site address (for the logo). */
export function passportImage(p: Passport, format: PassportFormat, origin: string, font: ArrayBuffer | null) {
  const size = PASSPORT_SIZES[format];
  const story = format === "story";
  const display = font ? "Fraunces" : "sans-serif";
  // fewer stamps → bigger stamps, so a new traveller's passport still looks full
  const few = p.stamps.length + (p.more ? 1 : 0) <= 6;
  const stampW = story ? (few ? 270 : 220) : few ? 190 : 150;
  const logo = `${origin}/brand/bucketlist-logo-cutout-160.png`;

  const stamps = [...p.stamps.map((s) => ({ ...s, more: false })), ...(p.more ? [{ flag: "✈️", name: `+${p.more} more`, more: true }] : [])];

  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f2f8fe", fontFamily: "sans-serif", color: INK }}>
        {/* header band */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: NAVY, color: "#fff", padding: story ? "56px 72px" : "36px 56px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: story ? 30 : 24, letterSpacing: 8, fontWeight: 700, color: SUN }}>BUCKETLIST</div>
            <div style={{ fontSize: story ? 64 : 48, fontFamily: display, fontWeight: 700 }}>Travel passport</div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={story ? 150 : 110} height={story ? 150 : 110} alt="" />
        </div>

        {/* who + how many */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: story ? "64px 72px 24px" : "28px 56px 8px" }}>
          <div style={{ fontSize: story ? 44 : 34, color: MUTED }}>{passportHeadline(p)}</div>
          <div style={{ display: "flex", alignItems: "baseline", fontFamily: display, fontWeight: 700, color: NAVY, lineHeight: 1 }}>
            <span style={{ fontSize: story ? 220 : 140 }}>{p.count}</span>
            <span style={{ fontSize: story ? 80 : 56, marginLeft: 20 }}>{p.count === 1 ? "country" : "countries"}</span>
          </div>
          <div style={{ display: "flex", marginTop: story ? 16 : 6, fontSize: story ? 36 : 28, fontWeight: 700, color: "#36730d", background: "#eaf5dc", borderRadius: 999, padding: "8px 28px" }}>
            {p.pct}% of the world
          </div>
        </div>

        {/* stamps */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", gap: story ? 28 : 18, padding: story ? "40px 56px" : "20px 40px", flexGrow: 1 }}>
          {stamps.map((s, i) => {
            const color = s.more ? MUTED : STAMP_COLORS[i % STAMP_COLORS.length];
            const round = i % 3 !== 1;
            const h = round ? stampW : Math.round(stampW * 0.75);
            return (
              <div
                key={i}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  width: stampW, height: h, borderRadius: round ? stampW : 18,
                  border: `${story ? 6 : 4}px ${s.more ? "dashed" : "solid"} ${color}`, color, background: "#fff",
                  transform: `rotate(${STAMP_TILTS[i % STAMP_TILTS.length]}deg)`,
                  marginTop: round ? 0 : (stampW - h) / 2,
                }}
              >
                <div style={{ display: "flex", flexShrink: 0, fontSize: (story ? 72 : 48) * (round ? 1 : 0.8), lineHeight: 1.1 }}>{s.flag}</div>
                <div style={{ fontSize: (story ? 20 : 14) * (s.name.length > 10 ? 0.8 : 1), fontWeight: 800, letterSpacing: s.name.length > 10 ? 1 : 2, textTransform: "uppercase", maxWidth: stampW - (round ? 44 : 28), textAlign: "center", lineHeight: 1.2, flexShrink: 0, marginTop: story ? 6 : 4 }}>
                  {s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name}
                </div>
                {!s.more && <div style={{ display: "flex", flexShrink: 0, fontSize: story ? 14 : 10, fontWeight: 700, letterSpacing: 3, opacity: 0.8, lineHeight: 1.3 }}>VISITED</div>}
              </div>
            );
          })}
        </div>

        {/* next up + footer */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: story ? "0 72px 72px" : "0 56px 40px", gap: story ? 28 : 14 }}>
          {p.nextUp.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", fontSize: story ? 38 : 28, background: "#fff2c7", borderRadius: 999, padding: story ? "16px 40px" : "10px 28px" }}>
              <span style={{ fontWeight: 700, marginRight: 14 }}>Next up 💛</span>
              <span>{p.nextUp.join(" · ")}</span>
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", fontSize: story ? 34 : 26, color: MUTED }}>
            Plan yours free →&nbsp;<span style={{ fontWeight: 800, color: NAVY }}>mybucketlist.travel</span>
          </div>
        </div>
      </div>
    ),
    {
      width: size.width,
      height: size.height,
      emoji: "twemoji",
      fonts: font ? [{ name: "Fraunces", data: font, weight: 700, style: "normal" }] : undefined,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
  return image;
}
