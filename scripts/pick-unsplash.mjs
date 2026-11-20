#!/usr/bin/env node
/**
 * Picks one bright Unsplash photo per guide destination and saves it to lib/guide/unsplash-picks.json.
 * Runs once (results are committed), so the live site never searches Unsplash for these.
 *
 *   node scripts/pick-unsplash.mjs                 # fill in any destinations without a pick
 *   node scripts/pick-unsplash.mjs --next japan    # swap Japan's photo for the next-best one
 *   node scripts/pick-unsplash.mjs --query "japan=Kyoto temple autumn"   # re-pick with a custom search
 *
 * Needs UNSPLASH_ACCESS_KEY in .env.local. Stops politely when the hourly limit runs low; just run again later.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const env = Object.fromEntries(
  fs.readFileSync(path.join(root, ".env.local"), "utf8").split("\n").filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const KEY = env.UNSPLASH_ACCESS_KEY;
if (!KEY) {
  console.error("Add UNSPLASH_ACCESS_KEY=... to .env.local first.");
  process.exit(1);
}

const OUT = path.join(root, "lib/guide/unsplash-picks.json");
const picks = JSON.parse(fs.readFileSync(OUT, "utf8"));
const inspo = fs.readFileSync(path.join(root, "lib/inspiration.ts"), "utf8");
const dest = fs.readFileSync(path.join(root, "lib/guide/destinations.ts"), "utf8");
const countryName = Object.fromEntries([...dest.matchAll(/c\(\{ id: "([^"]+)".*?name: "([^"]+)"/g)].map((m) => [m[1], m[2]]));
const spots = [...inspo.matchAll(/^ {2}"?([a-z-]+)"?: \{ spot: "([^"]+)"/gm)].map((m) => ({ id: m[1], spot: m[2] }));

const args = process.argv.slice(2);
const next = args.includes("--next") ? args[args.indexOf("--next") + 1] : null;
const custom = args.includes("--query") ? args[args.indexOf("--query") + 1].split("=") : null;

// same ranking as lib/unsplash.ts (kept in sync by tests on the TS side)
function hsl(hex) {
  const m = (hex ?? "").match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return { s: 0, l: 0.5 };
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  return { s: max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min), l };
}
function rank(results) {
  return results
    .filter((r) => r.width >= r.height * 1.2 && r.width >= 1600)
    .map((r) => {
      const { s, l } = hsl(r.color);
      const colour = s >= 0.25 ? 1 : s >= 0.12 ? 0.6 : 0.25;
      const light = l < 0.18 ? 0.3 : l > 0.85 ? 0.6 : 1;
      return { r, score: Math.log10(10 + r.likes) * colour * light };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.r);
}

let remaining = 50;
async function api(url) {
  const res = await fetch(url, { headers: { Authorization: `Client-ID ${KEY}`, "Accept-Version": "v1" } });
  remaining = Number(res.headers.get("x-ratelimit-remaining") ?? remaining);
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

const todo = spots.filter((s) => (next ? s.id === next : custom ? s.id === custom[0] : !picks[s.id]));
if (!todo.length) console.log("Nothing to do: every destination has a photo.");
for (const s of todo) {
  if (remaining < 3) {
    console.log(`⏸  Hourly Unsplash limit nearly used. Run again in an hour to finish (${todo.length} left).`);
    break;
  }
  const country = countryName[s.id] ?? "";
  const query = custom ? custom[1] : s.spot.includes(country) || s.spot === country ? s.spot : `${s.spot} ${country}`;
  const json = await api(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=20&orientation=landscape&content_filter=high&order_by=relevant`);
  let ranked = rank(json.results ?? []);
  if (next && picks[s.id]) {
    const at = ranked.findIndex((r) => r.id === picks[s.id].id);
    ranked = [...ranked.slice(at + 1), ...ranked.slice(0, Math.max(at, 0))];
  }
  const best = ranked[0];
  if (!best) {
    console.log(`–  ${s.id}: no good photo for "${query}" (keeps the Wikimedia one)`);
    continue;
  }
  await api(best.links.download_location).catch(() => {}); // Unsplash guideline: register the choice
  picks[s.id] = { id: best.id, raw: best.urls.raw, alt: best.alt_description ?? "", author: best.user.name, authorUrl: best.user.links.html, color: best.color ?? "", likes: best.likes, query };
  fs.writeFileSync(OUT, JSON.stringify(picks, null, 1) + "\n");
  console.log(`✓  ${s.id.padEnd(13)} ${query.padEnd(34)} by ${best.user.name} (${best.likes} likes, ${best.color})`);
}
console.log(`Done. ${Object.keys(picks).length}/${spots.length} destinations have Unsplash photos. (${remaining} requests left this hour)`);
