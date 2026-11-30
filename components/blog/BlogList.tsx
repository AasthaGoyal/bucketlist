import Link from "next/link";
import { blogPagePath, heroGuideId, heroPhoto, postPath, type Post } from "@/lib/blog";
import { inspoSrcSet } from "@/lib/inspiration";
import { guideCountry } from "@/lib/guide/guide-page";

const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-NZ", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function PostCard({ p }: { p: Post }) {
  const hero = heroPhoto(p, 960);
  const gid = heroGuideId(p);
  const c = guideCountry(p.country);
  return (
    <li className="card overflow-hidden">
      <Link href={postPath(p.slug)} className="block h-full hover:bg-surface-2/50">
        {hero && (
          <div className="aspect-[16/9] bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={hero.url} srcSet={gid ? inspoSrcSet(gid, { card: "16:9" }) : undefined} sizes="(min-width: 640px) 420px, 100vw" alt={p.heroAlt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
          </div>
        )}
        <div className="space-y-1.5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{c?.name} · {p.readingMinutes} min read</p>
          <h2 className="font-display text-xl font-bold leading-snug text-brand">{p.title}</h2>
          <p className="text-sm text-muted">{p.description}</p>
          <p className="text-xs text-muted"><time dateTime={p.publishedAt}>{fmt(p.publishedAt)}</time></p>
        </div>
      </Link>
    </li>
  );
}

export function BlogList({ posts, page, pages }: { posts: Post[]; page: number; pages: number }) {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="space-y-2 text-center">
        <h1 className="font-display text-4xl font-bold text-brand sm:text-5xl">Travel blog{page > 1 ? ` · page ${page}` : ""}</h1>
        <p className="mx-auto max-w-2xl text-lg text-muted">Itineraries, real costs, the best months to go and the mistakes to skip, with personal tips from Aastha.</p>
      </header>
      {posts.length ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{posts.map((p) => <PostCard key={p.slug} p={p} />)}</ul>
      ) : (
        <p className="card p-6 text-center text-lg">✍️ The first articles are on their way. Meanwhile, browse the <Link href="/guides" className="font-semibold text-brand underline">travel guides</Link>.</p>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-3">
          {page > 1 && <Link href={blogPagePath(page - 1)} className="btn border border-line bg-white px-4 py-2" rel="prev">← Newer</Link>}
          <span className="text-sm text-muted">Page {page} of {pages}</span>
          {page < pages && <Link href={blogPagePath(page + 1)} className="btn border border-line bg-white px-4 py-2" rel="next">Older →</Link>}
        </nav>
      )}
    </div>
  );
}
