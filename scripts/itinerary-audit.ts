/**
 * Itinerary audit: checks every /guides/<country>/<n>-day-itinerary page in sitemap.xml on a local production build.
 *
 *   npm run build && npm run itinerary:audit
 *
 * Starts `next start` on port 4324 (or uses AUDIT_BASE, e.g. AUDIT_BASE=http://localhost:4324). For each page:
 *  - the intro mustn't name a different trip length ("a week" on a 10-day page)
 *  - no single travel leg over 6 hours
 *  - <title> ≤ 60 characters, meta description 120–160
 *  - main content of at least ~800 words (reported, sorted by Search Console impressions; doesn't fail the run)
 * Exits 1 if any of the first three fail.
 */
import { spawn, type ChildProcess } from "node:child_process";

const SITE = "https://www.mybucketlist.travel";
const PORT = 4324;
const MAX_LEG_MIN = 6 * 60;
const MIN_WORDS = 800;
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

/** Search Console impressions (week to 3 Dec 2026, from the weekly report), to sort the thin-page list. */
const IMPRESSIONS: Record<string, number> = {
  "/guides/spain/7-day-itinerary": 71,
  "/guides/switzerland/5-day-itinerary": 44,
  "/guides/italy/14-day-itinerary": 33,
  "/guides/new-zealand/10-day-itinerary": 28,
  "/guides/spain/10-day-itinerary": 26,
  "/guides/portugal/5-day-itinerary": 24,
};

const NUMBER_WORDS: Record<string, number> = { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fourteen: 14, "twenty-one": 21 };

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;|&#160;/g, " ");
const text = (html: string) => decode(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Trip lengths an intro mentions, in days ("a week" = 7, "ten days" = 10, "a fortnight" = 14). */
export function lengthsMentioned(intro: string): number[] {
  const t = intro.toLowerCase();
  const out: number[] = [];
  if (/\b(a|one) week\b|\bweek-long\b/.test(t)) out.push(7);
  if (/\bfortnight\b|\btwo weeks\b/.test(t)) out.push(14);
  if (/\bthree weeks\b/.test(t)) out.push(21);
  if (/\b(a |long )?weekend\b/.test(t)) out.push(2);
  for (const m of t.matchAll(/\b(\d{1,2}|three|four|five|six|seven|eight|nine|ten|twelve|fourteen|twenty-one)[ -]days?\b(?! (in|on|at|for) [a-z]+ (alone|itself))/g)) {
    // only whole-trip lengths: "10 days is enough", "this 7-day trip"; not "at least three days in Paris"
    const before = t.slice(Math.max(0, m.index! - 12), m.index);
    const after = t.slice(m.index! + m[0].length, m.index! + m[0].length + 14);
    if (/at least |give it |spend |about |two |a few /.test(before)) continue;
    if (/^ in [a-z]/.test(after) && !/^ in (japan|italy|thailand|france|spain|greece|switzerland|vietnam|portugal|new zealand)/.test(after)) continue;
    out.push(Number(m[1]) || NUMBER_WORDS[m[1]]);
  }
  return out;
}

type Result = { path: string; days: number; fails: string[]; words: number };

function audit(path: string, html: string): Result {
  const days = Number(path.match(/\/(\d+)-day-itinerary$/)![1]);
  const fails: string[] = [];
  const head = html.slice(0, Math.max(0, html.indexOf("</head>")));

  const title = decode(head.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "");
  if (!title || title.length > 60) fails.push(`title ${title.length} chars: "${title}"`);
  const desc = decode(head.match(/<meta\s[^>]*name="description"[^>]*content="([^"]*)"/i)?.[1] ?? "");
  if (desc.length < 120 || desc.length > 160) fails.push(`description ${desc.length} chars: "${desc}"`);

  const intro = [...html.matchAll(/<p[^>]*data-audit="intro"[^>]*>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])).join(" ");
  if (!intro) fails.push("no intro found (data-audit=\"intro\")");
  const wrong = lengthsMentioned(intro).filter((n) => n !== days);
  if (wrong.length) fails.push(`intro names a ${wrong.join("/")}-day trip on a ${days}-day page: "${intro.slice(0, 160)}…"`);

  for (const m of html.matchAll(/<p[^>]*data-leg-min="(\d+)"[^>]*>([\s\S]*?)<\/p>/g)) {
    const min = Number(m[1]);
    if (min > MAX_LEG_MIN) fails.push(`leg over 6 h (${Math.floor(min / 60)} h ${min % 60} m): ${text(m[2]).replace(/^Getting there: /, "").split(" · ").slice(0, 2).join(" · ")}`);
  }

  const article = html.match(/<article[\s\S]*<\/article>/)?.[0] ?? "";
  const words = text(article).split(" ").filter((w) => /[a-z0-9]/i.test(w)).length;
  return { path, days, fails, words };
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

async function main() {
  let server: ChildProcess | null = null;
  let base = process.env.AUDIT_BASE ?? "";
  if (!base) {
    base = `http://localhost:${PORT}`;
    const busy = await fetch(base + "/robots.txt").then(() => true, () => false);
    if (busy) throw new Error(`Port ${PORT} is already in use (an old server?). Stop it first so we test the fresh build.`);
    server = spawn("./node_modules/.bin/next", ["start", "-p", String(PORT)], { stdio: "ignore", detached: true });
  }
  try {
    await waitForServer(base);
    const sitemap = await (await fetch(base + "/sitemap.xml")).text();
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim().replace(SITE, "")).filter((p) => /^\/guides\/[^/]+\/\d+-day-itinerary$/.test(p));
    if (!paths.length) throw new Error("no itinerary pages in sitemap.xml");

    const results: Result[] = [];
    for (const path of paths) {
      const res = await fetch(base + path, { headers: { "user-agent": GOOGLEBOT } });
      results.push(res.status === 200 ? audit(path, await res.text()) : { path, days: 0, fails: [`status ${res.status}`], words: 0 });
    }

    const failing = results.filter((r) => r.fails.length);
    console.log(`Checked ${results.length} itinerary pages.\n`);
    for (const r of failing) console.log(`❌ ${r.path}\n  - ${r.fails.join("\n  - ")}`);

    const thin = results.filter((r) => r.words < MIN_WORDS).sort((a, b) => (IMPRESSIONS[b.path] ?? 0) - (IMPRESSIONS[a.path] ?? 0) || a.words - b.words);
    console.log(`\nThin pages (under ${MIN_WORDS} words of main content), most Search Console impressions first:`);
    for (const r of thin) console.log(`  ${String(r.words).padStart(4)} words  ${IMPRESSIONS[r.path] ? `${String(IMPRESSIONS[r.path]).padStart(3)} impr.` : "         "}  ${r.path}`);
    if (!thin.length) console.log("  none");
    console.log("\nWord counts: " + results.map((r) => `${r.path.replace("/guides/", "")} ${r.words}`).join(", "));

    console.log(failing.length ? `\n❌ ${failing.length} page(s) with intro, leg, title or description problems` : "\n✅ No intro, leg, title or description problems");
    return failing.length ? 1 : 0;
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

if (import.meta.url === `file://${process.argv[1]}`) main().then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
