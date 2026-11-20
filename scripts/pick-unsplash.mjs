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
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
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

/** Iconic, colourful postcard shots for each destination. */
const QUERIES = {
  switzerland: "Lauterbrunnen valley summer waterfall", france: "Eiffel Tower sparkling night Paris", italy: "Positano Amalfi coast colorful",
  spain: "Seville Plaza de Espana", portugal: "Lisbon yellow tram", germany: "Neuschwanstein castle autumn",
  austria: "Hallstatt lake village", netherlands: "tulip fields windmill Netherlands", belgium: "Bruges canal houses",
  uk: "Isle of Skye Old Man of Storr", ireland: "Cliffs of Moher sunset", greece: "Santorini Oia blue domes sunset",
  croatia: "Plitvice lakes turquoise waterfall", czechia: "Prague old town sunset", hungary: "Budapest parliament night lights",
  poland: "Krakow main square", norway: "Lofoten Reine red cabins", sweden: "Stockholm Gamla Stan colorful houses",
  denmark: "Nyhavn colorful houses Copenhagen", iceland: "Iceland northern lights", finland: "Lapland northern lights snow",
  turkey: "Cappadocia hot air balloons sunrise", morocco: "Chefchaouen blue city", egypt: "Giza pyramids camels sunset",
  uae: "Dubai skyline night", "south-africa": "Cape Town Table Mountain sunset", kenya: "Maasai Mara safari sunset",
  india: "Taj Mahal sunrise", thailand: "Phi Phi island longtail boat turquoise", vietnam: "Ha Long Bay boats",
  indonesia: "Bali rice terraces", japan: "Kyoto cherry blossoms", "south-korea": "Gyeongbokgung palace hanbok",
  singapore: "Gardens by the Bay supertrees night", "sri-lanka": "Sri Lanka tea plantation train", maldives: "Maldives overwater villas turquoise",
  nepal: "Himalaya prayer flags", usa: "Grand Canyon sunset", canada: "Moraine Lake Banff",
  mexico: "Chichen Itza", peru: "Machu Picchu", brazil: "Rio de Janeiro Sugarloaf sunset",
  argentina: "Perito Moreno glacier", australia: "Sydney Opera House harbour sunset", "new-zealand": "Milford Sound",
};

const args = process.argv.slice(2);
const next = args.includes("--next") ? args[args.indexOf("--next") + 1] : null;
const custom = args.includes("--query") ? args[args.indexOf("--query") + 1].split("=") : null;

// ── how colourful a photo really is, from its blur_hash (a tiny 6×4 preview) ──
const B83 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";
const d83 = (str) => [...str].reduce((v, c) => v * 83 + B83.indexOf(c), 0);
const toLin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const toSrgb = (v) => { v = Math.max(0, Math.min(1, v)); return Math.round(v <= 0.0031308 ? v * 12.92 * 255 : (1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255); };
const signPow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
function blurPixels(hash, W = 6, H = 4) {
  if (!hash || hash.length < 6) return null;
  const size = d83(hash[0]); const nx = (size % 9) + 1; const ny = Math.floor(size / 9) + 1;
  const maxAc = (d83(hash[1]) + 1) / 166;
  const comps = [];
  const dc = d83(hash.slice(2, 6)); comps.push([toLin(dc >> 16), toLin((dc >> 8) & 255), toLin(dc & 255)]);
  for (let i = 1; i < nx * ny; i++) {
    const v = d83(hash.slice(4 + i * 2, 6 + i * 2));
    const q = [Math.floor(v / 361), Math.floor(v / 19) % 19, v % 19];
    comps.push(q.map((x) => signPow((x - 9) / 9, 2) * maxAc));
  }
  const px = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const basis = Math.cos((Math.PI * x * i) / W) * Math.cos((Math.PI * y * j) / H);
      const c = comps[i + j * nx]; r += c[0] * basis; g += c[1] * basis; b += c[2] * basis;
    }
    px.push([toSrgb(r), toSrgb(g), toSrgb(b)]);
  }
  return px;
}
/** Hasler–Süsstrunk colourfulness (0 ≈ grey, 60+ = vivid) and mean brightness (0–255). */
function colourfulness(hash) {
  const px = blurPixels(hash);
  if (!px) return { c: 20, l: 128 };
  const rg = px.map(([r, g]) => r - g), yb = px.map(([r, g, b]) => (r + g) / 2 - b);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const sd = (a) => Math.sqrt(mean(a.map((v) => (v - mean(a)) ** 2)));
  const c = Math.sqrt(sd(rg) ** 2 + sd(yb) ** 2) + 0.3 * Math.sqrt(mean(rg) ** 2 + mean(yb) ** 2);
  const l = mean(px.map(([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b));
  return { c, l };
}
function rank(results) {
  return results
    .filter((r) => r.width >= r.height * 1.2 && r.width >= 1600)
    .map((r) => {
      const { c, l } = colourfulness(r.blur_hash);
      const light = l < 55 ? 0.45 : l < 80 ? 0.8 : l > 225 ? 0.7 : 1;
      // colour matters most; likes break ties between equally vivid shots
      return { r, c, score: (0.35 + Math.min(c, 90) / 45) * light * Math.log10(10 + r.likes) };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => Object.assign(x.r, { _colour: Math.round(x.c) }));
}

let remaining = 50;
async function api(url) {
  const res = await fetch(url, { headers: { Authorization: `Client-ID ${KEY}`, "Accept-Version": "v1" } });
  remaining = Number(res.headers.get("x-ratelimit-remaining") ?? remaining);
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

// redo anything picked with an older (non-iconic) search
const wanted = (s) => QUERIES[s.id] ?? s.spot;
const todo = spots.filter((s) => (next ? s.id === next : custom ? s.id === custom[0] : !picks[s.id] || picks[s.id].query !== wanted(s)));
if (!todo.length) console.log("Nothing to do: every destination has a photo.");
for (const s of todo) {
  if (remaining < 3) {
    console.log(`⏸  Hourly Unsplash limit nearly used. Run again in an hour to finish (${todo.length} left).`);
    break;
  }
  const country = countryName[s.id] ?? "";
  const query = custom ? custom[1] : next && picks[s.id]?.query ? picks[s.id].query : wanted(s);
  const json = await api(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=30&orientation=landscape&content_filter=high&order_by=relevant`);
  let ranked = rank(json.results ?? []);
  if (next && picks[s.id]) {
    const at = ranked.findIndex((r) => r.id === picks[s.id].id);
    ranked = [...ranked.slice(at + 1), ...ranked.slice(0, Math.max(at, 0))];
  }
  const best = ranked[0];
  void country;
  if (!best) {
    console.log(`–  ${s.id}: no good photo for "${query}" (keeps the Wikimedia one)`);
    continue;
  }
  await api(best.links.download_location).catch(() => {}); // Unsplash guideline: register the choice
  picks[s.id] = { id: best.id, raw: best.urls.raw, alt: best.alt_description ?? "", author: best.user.name, authorUrl: best.user.links.html, color: best.color ?? "", likes: best.likes, query };
  fs.writeFileSync(OUT, JSON.stringify(picks, null, 1) + "\n");
  console.log(`✓  ${s.id.padEnd(13)} ${query.padEnd(40)} by ${best.user.name} (${best.likes} likes, colour ${best._colour})`);
}
console.log(`Done. ${Object.keys(picks).length}/${spots.length} destinations have Unsplash photos. (${remaining} requests left this hour)`);
