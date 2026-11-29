/**
 * SEO audit: checks every URL in sitemap.xml against a local production build.
 *
 *   npm run build && npm run seo:audit
 *
 * Starts `next start` on port 4322 (or uses AUDIT_BASE if set, e.g. AUDIT_BASE=http://localhost:4322),
 * then for each sitemap page checks: 200, exactly one <h1>, self-canonical, description 120–160 chars,
 * no noindex, <title> ≤ 60 chars. Also spot-checks pages that must stay out of Google.
 * Exits 1 if anything fails.
 */
import { spawn, type ChildProcess } from "node:child_process";

const SITE = "https://www.mybucketlist.travel";
const PORT = 4322;
const GOOGLEBOT = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

type Page = { status: number; html: string; location: string | null };

async function get(base: string, path: string): Promise<Page> {
  // as Googlebot: Next.js streams metadata later for normal browsers, but puts it in <head> for crawlers
  const res = await fetch(base + path, { redirect: "manual", headers: { "user-agent": GOOGLEBOT } });
  return { status: res.status, html: res.status === 200 ? await res.text() : "", location: res.headers.get("location") };
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Only the <head> part, so text inside the page body can't fool the checks. */
function head(html: string) {
  const end = html.indexOf("</head>");
  return end > 0 ? html.slice(0, end) : html;
}

function metaContent(html: string, name: string): string[] {
  const out: string[] = [];
  for (const m of head(html).matchAll(/<meta\s[^>]*>/gi)) {
    const tag = m[0];
    if (new RegExp(`name="${name}"`, "i").test(tag)) {
      const c = tag.match(/content="([^"]*)"/i);
      if (c) out.push(decode(c[1]));
    }
  }
  return out;
}

function checkIndexable(url: string, page: Page): string[] {
  const fails: string[] = [];
  if (page.status !== 200) return [`status ${page.status}${page.location ? ` → ${page.location}` : ""}`];
  const { html } = page;

  const h1s = (html.match(/<h1[\s>]/gi) ?? []).length;
  if (h1s !== 1) fails.push(`${h1s} <h1> tags (want 1)`);

  const canon = [...head(html).matchAll(/<link\s[^>]*rel="canonical"[^>]*>/gi)].map((m) => decode(m[0].match(/href="([^"]*)"/i)?.[1] ?? ""));
  if (canon.length !== 1) fails.push(`${canon.length} canonical tags`);
  else if (canon[0].replace(/\/$/, "") !== url.replace(/\/$/, "")) fails.push(`canonical is ${canon[0]}`); // "…travel" and "…travel/" are the same page

  const desc = metaContent(html, "description");
  if (desc.length !== 1) fails.push(`${desc.length} meta descriptions`);
  else if (desc[0].length < 120 || desc[0].length > 160) fails.push(`description ${desc[0].length} chars: "${desc[0]}"`);

  if (metaContent(html, "robots").some((r) => /noindex/i.test(r))) fails.push("has noindex");

  const ogImage = [...head(html).matchAll(/<meta\s[^>]*property="og:image"[^>]*>/gi)].map((m) => decode(m[0].match(/content="([^"]*)"/i)?.[1] ?? ""));
  if (!ogImage.length) fails.push("no og:image");
  if (/\/guides\/[^/]+/.test(url)) {
    // guide, itinerary and city pages: a 1200×630 card and Pinterest rich-pin tags
    if (!ogImage.some((u) => u.includes("/pins/og/"))) fails.push(`og:image isn't the 1200×630 card: ${ogImage[0] ?? "none"}`);
    if (!/property="og:image:width" content="1200"/.test(head(html))) fails.push("og:image width isn't 1200");
    if (!/name="pinterest-rich-pin" content="true"/.test(head(html))) fails.push("no pinterest-rich-pin meta");
    if (!/property="article:modified_time"/.test(head(html))) fails.push("no article:modified_time");
    if (!html.includes("pinterest.com/pin/create/button/")) fails.push("no Save to Pinterest button");
  }

  const title = decode(head(html).match(/<title>([^<]*)<\/title>/i)?.[1] ?? "");
  if (!title) fails.push("no <title>");
  else if (title.length > 60) fails.push(`title ${title.length} chars: "${title}"`);
  return fails;
}

async function waitForServer(base: string) {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(base + "/robots.txt");
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Server at ${base} didn't start`);
}

async function portBusy(base: string) {
  try {
    await fetch(base + "/robots.txt");
    return true;
  } catch {
    return false;
  }
}

async function main() {
  let server: ChildProcess | null = null;
  let base = process.env.AUDIT_BASE ?? "";
  if (!base) {
    base = `http://localhost:${PORT}`;
    if (await portBusy(base)) throw new Error(`Port ${PORT} is already in use (an old server?). Stop it first so we test the fresh build.`);
    // own process group, so stopping it also stops the next-server child it starts
    server = spawn("./node_modules/.bin/next", ["start", "-p", String(PORT)], { stdio: "ignore", detached: true });
  }
  try {
    await waitForServer(base);
    const sitemap = await (await fetch(base + "/sitemap.xml")).text();
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
    if (!urls.length) throw new Error("sitemap.xml has no URLs");

    const failures: [string, string[]][] = [];
    for (const url of urls) {
      const path = url.replace(SITE, "") || "/";
      const fails = checkIndexable(url, await get(base, path));
      if (fails.length) failures.push([path, fails]);
    }

    // pages that must stay out of Google
    const spot: [string, (p: Page) => string | null][] = [
      ["/login", (p) => (p.status === 200 && metaContent(p.html, "robots").some((r) => /noindex/.test(r)) ? null : "should be noindex")],
      ["/signup", (p) => (p.status === 200 && metaContent(p.html, "robots").some((r) => /noindex/.test(r)) ? null : "should be noindex")],
      ["/forgot", (p) => (p.status === 200 && metaContent(p.html, "robots").some((r) => /noindex/.test(r)) ? null : "should be noindex")],
      ["/verify", (p) => (p.status === 200 && metaContent(p.html, "robots").some((r) => /noindex/.test(r)) ? null : "should be noindex")],
      ["/explore?add=sweden", (p) => (metaContent(p.html, "robots").some((r) => /noindex/.test(r)) && /rel="canonical" href="https:\/\/www\.mybucketlist\.travel\/explore"/.test(p.html) ? null : "should be noindex with canonical /explore")],
      ["/day", (p) => (p.status === 404 ? null : `should 404, got ${p.status}`)],
      ["/guides/turkiye", (p) => (p.status === 308 && p.location?.endsWith("/guides/turkey") ? null : `should 308 to /guides/turkey, got ${p.status} ${p.location ?? ""}`)],
      ["/trips", (p) => (p.status === 307 && p.location?.includes("/login?next=%2Ftrips") ? null : `should redirect to login, got ${p.status} ${p.location ?? ""}`)],
    ];
    // share images render for a sample of each page type (rendering all ~200 would take minutes)
    for (const path of ["japan", "new-zealand", "japan/10-day-itinerary", "italy/7-day-itinerary", "new-zealand/queenstown", "italy/florence"]) {
      for (const [format, w, h] of [["pin", 1000, 1500], ["og", 1200, 630]] as const) {
        const res = await fetch(`${base}/pins/${format}/${path}.png`);
        const buf = Buffer.from(await res.arrayBuffer());
        const width = buf.length > 24 ? buf.readUInt32BE(16) : 0;
        const height = buf.length > 24 ? buf.readUInt32BE(20) : 0;
        if (res.status !== 200 || !res.headers.get("content-type")?.includes("image/png") || width !== w || height !== h)
          failures.push([`/pins/${format}/${path}.png`, [`status ${res.status}, ${res.headers.get("content-type")}, ${width}×${height} (want ${w}×${h})`]]);
      }
    }
    if ((await fetch(`${base}/pins/pin/narnia.png`)).status !== 404) failures.push(["/pins/pin/narnia.png", ["should 404"]]);

    for (const [path, check] of spot) {
      const problem = check(await get(base, path));
      if (problem) failures.push([path, [problem]]);
    }

    console.log(`Checked ${urls.length} sitemap URLs + ${spot.length} spot checks.`);
    if (!failures.length) {
      console.log("✅ All passed");
      return 0;
    }
    console.log(`❌ ${failures.length} page(s) with problems:\n`);
    for (const [path, fails] of failures) console.log(`${path}\n  - ${fails.join("\n  - ")}`);
    return 1;
  } finally {
    if (server?.pid) {
      try {
        process.kill(-server.pid, "SIGTERM");
      } catch {
        /* already stopped */
      }
    }
  }
}

main().then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
