import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { blogOgPath as ogPath, getPost, heroGuideId, heroPhoto, postPath, type Post } from "@/lib/blog";
import { SITE_URL, guideCountry, planHref } from "@/lib/guide/guide-page";
import { HeroPhoto } from "@/components/HeroPhoto";
import { PostBody } from "@/components/blog/mdx";
import { BookingLinks, DisclosureLine, PlanTripBox, bookingOffers } from "@/components/blog/BlogParts";

// Cached at Vercel's edge: built on the first visit after a deploy, then refreshed at most once a day. None are built
// during the deploy itself, so it doesn't call the photo, weather and tour APIs for every page at once.
export const revalidate = 86400;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> };

async function load({ params, searchParams }: Props): Promise<Post | null> {
  const { slug } = await params;
  // Drafts preview in development only. Not reading searchParams in production keeps posts cacheable.
  const preview = process.env.NODE_ENV !== "production" && (await searchParams).preview === "1";
  return getPost(slug, { preview });
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const p = await load(props);
  if (!p) return { title: "Article not found", robots: { index: false } };
  const path = postPath(p.slug);
  const og = ogPath(p.slug);
  return {
    title: { absolute: p.title },
    description: p.description,
    alternates: { canonical: path },
    ...(p.status === "draft" ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: p.title,
      description: p.description,
      url: path,
      type: "article",
      siteName: "Bucketlist",
      publishedTime: `${p.publishedAt}T00:00:00Z`,
      modifiedTime: `${p.updatedAt}T00:00:00Z`,
      authors: [p.author],
      section: "Travel blog",
      tags: p.tags,
      images: [{ url: og, width: 1200, height: 630, alt: p.title }],
    },
    twitter: { card: "summary_large_image", title: p.title, description: p.description, images: [og] },
    other: { "pinterest-rich-pin": "true" },
  };
}

const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-NZ", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function BlogPostPage(props: Props) {
  const p = await load(props);
  if (!p) notFound();
  const c = guideCountry(p.country)!;
  const path = postPath(p.slug);
  const hero = heroPhoto(p);
  const hasLinks = bookingOffers(p.country, p.city).length > 0 || /<BookingLinks/.test(p.body);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: p.title,
      description: p.description,
      datePublished: `${p.publishedAt}T00:00:00Z`,
      dateModified: `${p.updatedAt}T00:00:00Z`,
      author: { "@type": "Person", name: p.author, url: `${SITE_URL}/blog` },
      publisher: { "@type": "Organization", name: "Bucketlist", logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.png` } },
      image: [`${SITE_URL}${ogPath(p.slug)}`, ...(hero ? [hero.url] : [])],
      mainEntityOfPage: `${SITE_URL}${path}`,
      about: { "@type": "Country", name: c.name },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
        { "@type": "ListItem", position: 3, name: p.title, item: `${SITE_URL}${path}` },
      ],
    },
  ];

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {p.status === "draft" && (
        <p className="rounded-xl bg-sun-tint p-3 text-sm font-semibold">📝 Draft preview (development only). Fill every “My tip”, then run <code>npm run blog:publish -- {p.slug}</code>.</p>
      )}
      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand">Home</Link> <span aria-hidden>›</span> <Link href="/blog" className="hover:text-brand">Blog</Link>{" "}
        <span aria-hidden>›</span> <span className="text-ink">{c.name}</span>
      </nav>

      <header className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
        {hero && (
          <div className="relative aspect-[2/1] sm:aspect-[16/9]">
            <HeroPhoto src={hero.url} guideId={heroGuideId(p)} alt={p.heroAlt} />
            {hero.credit && (
              hero.page ? (
                <a href={hero.page} target="_blank" rel="noopener noreferrer" className="absolute bottom-2 right-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] text-white">{hero.credit}</a>
              ) : (
                <span className="absolute bottom-2 right-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] text-white">{hero.credit}</span>
              )
            )}
          </div>
        )}
        <div className="space-y-3 p-6 sm:p-8">
          <h1 className="font-display text-3xl font-bold leading-tight text-brand sm:text-5xl">{p.title}</h1>
          <p className="text-sm text-muted">
            By {p.author} · <time dateTime={p.publishedAt}>{fmt(p.publishedAt)}</time>
            {p.updatedAt !== p.publishedAt && <> · updated <time dateTime={p.updatedAt}>{fmt(p.updatedAt)}</time></>} · {p.readingMinutes} min read
          </p>
        </div>
      </header>

      {hasLinks && <DisclosureLine />}

      {p.headings.length > 1 && (
        <nav aria-labelledby="toc" className="rounded-2xl bg-surface p-5 ring-1 ring-line">
          <p id="toc" className="font-semibold text-brand">In this article</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {p.headings.map((h) => (
              <li key={h.id}><a href={`#${h.id}`} className="hover:text-brand hover:underline">{h.text}</a></li>
            ))}
          </ol>
        </nav>
      )}

      <PostBody body={p.body} country={p.country} page={path} />

      <PlanTripBox country={p.country} />
      <BookingLinks country={p.country} city={p.city} page={path} title={`Book your ${c.name} trip`} />

      <p className="text-lg">
        More on {c.name}: <Link href={`/guides/${c.id}`} className="font-semibold text-brand underline underline-offset-4">the full {c.name} travel guide</Link> (costs, best
        months, top places) or <Link href={planHref(c)} className="font-semibold text-brand underline underline-offset-4">start planning</Link>.
      </p>
    </article>
  );
}
