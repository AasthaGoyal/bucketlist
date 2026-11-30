/* eslint-disable @next/next/no-img-element -- these <img> tags are drawn into a PNG by next/og, not shown in a page */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { displayFont } from "@/lib/passport-image";
import { inspoPhoto } from "@/lib/inspiration";
import { shareCardFor, type ShareCard } from "@/lib/guide/share-card";
import { cityPhoto } from "@/lib/guide/city-extras";
import { getPost, heroPhoto } from "@/lib/blog";
import { guideCountry } from "@/lib/guide/guide-page";

/**
 * Share images for guide, itinerary and city pages:
 *   /pins/pin/<country>[/<page>].png  → 1000×1500 Pinterest pin
 *   /pins/og/<country>[/<page>].png   → 1200×630 Open Graph / Twitter card
 * Outside /api/ on purpose: robots.txt blocks /api/, and Pinterest and social apps must be able to fetch these.
 */
const NAVY = "#0b3a7e";
const SUN = "#fdc520";
const SIZES = { pin: { width: 1000, height: 1500 }, og: { width: 1200, height: 630 } } as const;

let logoData: Promise<string> | null = null;
const logo = () =>
  (logoData ??= readFile(join(process.cwd(), "public/brand/bucketlist-logo-cutout-160.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`));

/** "blog/<slug>" → a card for a published post (title + reading time), else null. */
function blogCard(path: string): ShareCard | null {
  const m = path.match(/^blog\/([a-z0-9-]+)$/);
  const p = m ? getPost(m[1]) : null;
  const c = p ? guideCountry(p.country) : null;
  if (!p || !c) return null;
  return { eyebrow: `${c.name} · travel blog`, title: p.title, facts: `${p.readingMinutes} min read`, best: null, path: `/blog/${p.slug}`, kind: "blog", country: c, city: null, photo: heroPhoto(p)?.url ?? null };
}

async function photoUrl(card: ShareCard): Promise<string | null> {
  if (card.photo) return card.photo;
  if (card.city) return (await cityPhoto(card.country, card.city))?.url ?? inspoPhoto(card.country.id, 1280)?.url ?? null;
  return inspoPhoto(card.country.id, 1280)?.url ?? null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const [format, ...rest] = (await params).path;
  if (format !== "pin" && format !== "og") return new Response("Not found", { status: 404 });
  const joined = rest.join("/");
  if (!joined.endsWith(".png")) return new Response("Not found", { status: 404 });
  const key = joined.slice(0, -4);
  const card = key.startsWith("blog/") ? blogCard(key) : shareCardFor(key);
  if (!card) return new Response("Not found", { status: 404 });

  const [photo, font, mark] = await Promise.all([photoUrl(card), displayFont(), logo()]);
  const display = font ? "Fraunces" : "sans-serif";
  const size = SIZES[format];
  const pin = format === "pin";

  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: pin ? "column" : "row", background: "#f2f8fe", fontFamily: "sans-serif", color: NAVY }}>
        <div style={{ display: "flex", width: pin ? "100%" : 600, height: pin ? 900 : "100%", background: "#74c3fb" }}>
          {photo && <img src={photo} width={pin ? 1000 : 600} height={pin ? 900 : 630} style={{ objectFit: "cover" }} alt="" />}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flexGrow: 1, width: pin ? 1000 : 600, padding: pin ? "48px 64px 56px" : "48px 52px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: pin ? 34 : 28, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#2f6fb8" }}>{card.eyebrow}</div>
            <div style={{ fontFamily: display, fontSize: card.title.length > 40 ? (pin ? 64 : 40) : card.title.length > 14 ? (pin ? 84 : 64) : pin ? 112 : 80, fontWeight: 700, lineHeight: 1.02, marginTop: 10 }}>{card.title}</div>
            <div style={{ fontSize: pin ? 40 : 32, marginTop: 22, color: "#0e2240" }}>{card.facts}</div>
            {card.best && <div style={{ fontSize: pin ? 34 : 28, marginTop: 10, color: "#2a7a4b" }}>{card.best}</div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center" }}>
              <img src={mark} width={pin ? 84 : 56} height={pin ? 84 : 56} alt="" />
              <div style={{ fontFamily: display, fontSize: pin ? 44 : 28, fontWeight: 700, marginLeft: 10, marginRight: 16 }}>Bucketlist</div>
            </div>
            <div style={{ display: "flex", fontSize: pin ? 30 : 20, fontWeight: 700, background: SUN, borderRadius: 999, padding: pin ? "12px 28px" : "8px 18px" }}>
              mybucketlist.travel
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Fraunces", data: font, weight: 700, style: "normal" }] : undefined },
  );
  image.headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
  return image;
}
