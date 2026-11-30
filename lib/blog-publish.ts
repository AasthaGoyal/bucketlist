/**
 * Publishing rules for blog posts, shared by lib/blog.ts and scripts/blog-publish.ts.
 * No imports on purpose: the script runs in plain Node.
 */

/** Problems that block publishing: an empty <MyTip>, a self-closing placeholder, or any TODO left in the file. */
export function publishBlockers(raw: string): string[] {
  const out: string[] = [];
  [...raw.matchAll(/<MyTip[^>]*>([\s\S]*?)<\/MyTip>/g)].forEach((m, i) => {
    if (!m[1].replace(/\{\/\*[\s\S]*?\*\/\}/g, "").trim()) out.push(`My tip #${i + 1} is still empty`);
  });
  if (/<MyTip[^>]*\/>/.test(raw)) out.push("a self-closing <MyTip /> placeholder is still there");
  raw.split("\n").forEach((l, i) => {
    if (/\bTODO\b/.test(l)) out.push(`line ${i + 1}: ${l.trim().slice(0, 110)}`);
  });
  return out;
}

/** Sets status: published and both dates to `today` in the frontmatter. */
export function markPublished(raw: string, today: string): string {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) throw new Error("missing --- frontmatter ---");
  let fm = m[1];
  const set = (key: string, value: string) => {
    const re = new RegExp(`^${key}:.*$`, "m");
    fm = re.test(fm) ? fm.replace(re, `${key}: ${value}`) : `${fm}\n${key}: ${value}`;
  };
  set("status", "published");
  set("publishedAt", today);
  set("updatedAt", today);
  return raw.replace(m[1], fm);
}
