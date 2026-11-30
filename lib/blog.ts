/**
 * Blog posts: MDX files in content/blog/<slug>.mdx with YAML frontmatter.
 * Only status: "published" posts appear on the site, in the sitemap and the RSS feed.
 * Drafts open at /blog/<slug>?preview=1, in development only.
 * Server only (reads files).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { guideCountry } from "./guide/guide-page";
import { inspoPhoto } from "./inspiration";

export const BLOG_DIR = join(process.cwd(), "content/blog");
export const POSTS_PER_PAGE = 12;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD");

export const PostMetaSchema = z.object({
  title: z.string().min(10).max(110),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  description: z.string().min(50).max(155),
  country: z.string().refine((id) => !!guideCountry(id), "must match a /guides/<country> id"),
  city: z.string().optional(),
  /** an image URL, or "guide:<country id>" for that guide's hero photo (credit added automatically) */
  heroImage: z.string().min(1),
  heroAlt: z.string().min(3),
  heroCredit: z.string().optional(),
  publishedAt: isoDate,
  updatedAt: isoDate,
  author: z.string().default("Aastha"),
  tags: z.array(z.string()).default([]),
  status: z.enum(["draft", "published"]),
});
export type PostMeta = z.infer<typeof PostMetaSchema>;
export type Post = PostMeta & { body: string; readingMinutes: number; headings: { id: string; text: string }[] };

/** Splits "---\nyaml\n---\nbody" into frontmatter and body. */
export function splitFrontmatter(raw: string): { data: unknown; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error("missing --- frontmatter ---");
  return { data: parse(m[1]), body: m[2] };
}

/** Same ids as the article's <h2>s get (see components/blog/mdx.tsx). */
export const headingId = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Plain words of the body (no MDX comments, tags or markdown symbols), for reading time. */
export function readingMinutes(body: string): number {
  const words = body
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_>`[\]()|-]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function h2s(body: string) {
  return [...body.matchAll(/^## (.+)$/gm)].map((m) => ({ text: m[1].trim(), id: headingId(m[1].trim()) }));
}

export function parsePost(raw: string, file = "post"): Post {
  const { data, body } = splitFrontmatter(raw);
  const meta = PostMetaSchema.safeParse(data);
  if (!meta.success) throw new Error(`${file}: ${meta.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  return { ...meta.data, body, readingMinutes: readingMinutes(body), headings: h2s(body) };
}

function loadAll(): Post[] {
  let files: string[] = [];
  try {
    files = readdirSync(BLOG_DIR).filter((f) => f.endsWith(".mdx"));
  } catch {
    return [];
  }
  return files.map((f) => {
    const post = parsePost(readFileSync(join(BLOG_DIR, f), "utf8"), f);
    if (`${post.slug}.mdx` !== f) throw new Error(`${f}: slug "${post.slug}" must match the file name`);
    return post;
  });
}

const newestFirst = (a: Post, b: Post) => b.publishedAt.localeCompare(a.publishedAt) || a.title.localeCompare(b.title);

/** Published posts, newest first. `includeDrafts` is for previews in development only. */
export function getPosts({ includeDrafts = false } = {}): Post[] {
  return loadAll()
    .filter((p) => includeDrafts || p.status === "published")
    .sort(newestFirst);
}

export const canPreviewDrafts = () => process.env.NODE_ENV === "development";

export function getPost(slug: string, { preview = false } = {}): Post | null {
  const p = loadAll().find((x) => x.slug === slug) ?? null;
  if (!p) return null;
  if (p.status === "published") return p;
  return preview && canPreviewDrafts() ? p : null;
}

/** Up to n published posts about a country, newest first. */
export function postsForCountry(countryId: string, n = 3): Post[] {
  return getPosts().filter((p) => p.country === countryId).slice(0, n);
}

export const postPath = (slug: string) => `/blog/${slug}`;
export const blogOgPath = (slug: string) => `/pins/og/blog/${slug}.png`;
export const blogPinPath = (slug: string) => `/pins/pin/blog/${slug}.png`;
export const blogPagePath = (page: number) => (page <= 1 ? "/blog" : `/blog/page/${page}`);

export function pageOfPosts(page: number): { posts: Post[]; pages: number } | null {
  const all = getPosts();
  const pages = Math.max(1, Math.ceil(all.length / POSTS_PER_PAGE));
  if (!Number.isInteger(page) || page < 1 || page > pages) return null;
  return { posts: all.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE), pages };
}

export { publishBlockers } from "./blog-publish";
/** The guide country whose photo is the hero ("guide:<id>"), else null. */
export function heroGuideId(p: Pick<PostMeta, "heroImage">): string | null {
  return p.heroImage.match(/^guide:([a-z-]+)$/)?.[1] ?? null;
}

/** The hero photo to show: a guide's photo (with its credit) or the URL given. */
export function heroPhoto(p: Pick<PostMeta, "heroImage" | "heroCredit">, width: 960 | 1280 = 1280): { url: string; credit?: string; page?: string } | null {
  const m = p.heroImage.match(/^guide:([a-z-]+)$/);
  if (m) {
    const ph = inspoPhoto(m[1], width);
    return ph ? { url: ph.url, credit: ph.credit, page: ph.page } : null;
  }
  return /^https:\/\//.test(p.heroImage) || p.heroImage.startsWith("/") ? { url: p.heroImage, credit: p.heroCredit } : null;
}
