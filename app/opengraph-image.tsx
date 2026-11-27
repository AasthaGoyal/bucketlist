import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { displayFont } from "@/lib/passport-image";

// The picture shown when someone shares www.mybucketlist.travel (LinkedIn, WhatsApp, iMessage…).
// Pages with their own photo (each country guide) override it.
export const alt = "Bucketlist: dream it, plan it, go. Trip plans where every place is checked this year.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const NAVY = "#0b3a7e";

export default async function OpengraphImage() {
  const [logo, font] = await Promise.all([
    readFile(join(process.cwd(), "public/brand/bucketlist-logo-cutout-720.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`),
    displayFont(),
  ]);
  const display = font ? "Fraunces" : "sans-serif";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: "linear-gradient(180deg, #74c3fb 0%, #e3f4ff 100%)", padding: "0 70px", fontFamily: display }}>
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, color: NAVY }}>
          <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1 }}>Dream it.</div>
          <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1.05 }}>Plan it. Go!</div>
          <div style={{ fontSize: 34, marginTop: 28, maxWidth: 560, lineHeight: 1.3 }}>Free trip plans built around how you travel, with every place checked this year.</div>
          <div style={{ display: "flex", marginTop: 34, fontSize: 30, fontWeight: 700, background: "#fdc520", borderRadius: 999, padding: "12px 30px", alignSelf: "flex-start" }}>
            mybucketlist.travel
          </div>
        </div>
        <img src={logo} width={470} height={470} alt="" />
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Fraunces", data: font, weight: 700, style: "normal" }] : undefined },
  );
}
