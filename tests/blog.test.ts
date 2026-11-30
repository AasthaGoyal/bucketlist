import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BLOG_DIR, getPost, getPosts, h2s, headingId, heroPhoto, pageOfPosts, parsePost, publishBlockers, readingMinutes } from "@/lib/blog";
import { markPublished } from "@/lib/blog-publish";

const files = readdirSync(BLOG_DIR).filter((f) => f.endsWith(".mdx"));

describe("blog content", () => {
  it("every post is valid", () => {
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const f of files) {
      const p = parsePost(readFileSync(join(BLOG_DIR, f), "utf8"), f);
      expect(`${p.slug}.mdx`).toBe(f);
      expect(p.title.length).toBeLessThanOrEqual(60);
      expect(p.description.length).toBeLessThanOrEqual(155);
      expect(heroPhoto(p)).not.toBeNull();
      expect(p.body).not.toMatch(/hidden gem|nestled|vibrant tapestry|wanderlust/i);
      expect(p.body).toContain(`/guides/${p.country}`); // links to its guide
    }
  });
  it("published posts have no placeholders or TODOs left, and 3 filled tips", () => {
    for (const p of getPosts()) {
      const raw = readFileSync(join(BLOG_DIR, `${p.slug}.mdx`), "utf8");
      expect(publishBlockers(raw)).toEqual([]);
      expect(raw.match(/<MyTip[ >]/g)?.length).toBeGreaterThanOrEqual(3);
    }
  });
  it("only published posts reach the site, sitemap and feed", () => {
    const published = files.filter((f) => /^status: published$/m.test(readFileSync(join(BLOG_DIR, f), "utf8")));
    expect(getPosts()).toHaveLength(published.length);
    expect(getPosts({ includeDrafts: true })).toHaveLength(files.length);
    expect(getPost("japan-10-days-first-timers-itinerary")?.title).toMatch(/Japan/);
    expect(pageOfPosts(1)?.posts.length).toBe(Math.min(12, published.length));
  });
});

describe("helpers", () => {
  it("heading ids and reading time", () => {
    expect(headingId("Days 1–4: Tokyo")).toBe("days-1-4-tokyo");
    expect(h2s("intro\n## When to go\ntext\n## Costs\n")).toEqual([{ text: "When to go", id: "when-to-go" }, { text: "Costs", id: "costs" }]);
    expect(readingMinutes("word ".repeat(440) + "{/* TODO lots of hidden words here */}")).toBe(2);
  });
  it("publish blockers: empty tips and TODOs block; filled tips pass", () => {
    expect(publishBlockers("<MyTip>{/* TODO Aastha: x */}</MyTip>")).toHaveLength(2);
    expect(publishBlockers("<MyTip>Take the early train.</MyTip>")).toEqual([]);
    expect(publishBlockers("<MyTip />")).toHaveLength(1);
  });
  it("markPublished sets status and dates", () => {
    const raw = "---\ntitle: x\nstatus: draft\npublishedAt: 2026-11-30\nupdatedAt: 2026-11-30\n---\nbody";
    expect(markPublished(raw, "2027-01-05")).toBe("---\ntitle: x\nstatus: published\npublishedAt: 2027-01-05\nupdatedAt: 2027-01-05\n---\nbody");
  });
});
