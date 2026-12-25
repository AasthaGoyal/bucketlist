import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { blogPagePath, pageOfPosts } from "@/lib/blog";
import { BlogList } from "@/components/blog/BlogList";

// Cached at Vercel's edge: built on the first visit after a deploy, then refreshed at most once a day. None are built
// during the deploy itself, so it doesn't call the photo, weather and tour APIs for every page at once.
export const revalidate = 86400;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ n: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = Number((await params).n);
  return {
    title: { absolute: `Travel blog, page ${n} | Bucketlist` },
    description: `Older travel articles from Bucketlist, page ${n}: itineraries, real daily costs, the best months to go and mistakes to avoid, with personal tips.`,
    alternates: { canonical: blogPagePath(n) },
  };
}

export default async function BlogPage({ params }: Props) {
  const n = Number((await params).n);
  if (n === 1) permanentRedirect("/blog");
  const page = pageOfPosts(n);
  if (!page) notFound();
  return <BlogList posts={page.posts} page={n} pages={page.pages} />;
}
