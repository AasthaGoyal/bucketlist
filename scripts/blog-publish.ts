/**
 * npm run blog:publish -- <slug>
 * Publishes content/blog/<slug>.mdx: status → published, publishedAt/updatedAt → today.
 * Refuses while any <MyTip> is empty or any TODO is left, so nothing goes live without Aastha's own notes.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { markPublished, publishBlockers } from "../lib/blog-publish.ts";

const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error("Usage: npm run blog:publish -- <slug>");
  process.exit(1);
}
const file = join(process.cwd(), "content/blog", `${slug}.mdx`);
if (!existsSync(file)) {
  console.error(`No post at content/blog/${slug}.mdx`);
  process.exit(1);
}
const raw = readFileSync(file, "utf8");
const blockers = publishBlockers(raw);
if (blockers.length) {
  console.error(`✋ Not published: ${slug}\n${blockers.map((b) => `  • ${b}`).join("\n")}`);
  process.exit(1);
}
const d = new Date();
const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
writeFileSync(file, markPublished(raw, today));
console.log(`✅ Published ${slug} (dated ${today}). Commit and push to put it live.`);
