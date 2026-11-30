import type { Metadata } from "next";
import { getPosts, pageOfPosts } from "@/lib/blog";
import { BlogList } from "@/components/blog/BlogList";

export function generateMetadata(): Metadata {
  const empty = getPosts().length === 0;
  return {
    title: { absolute: "Travel blog: itineraries, costs & tips | Bucketlist" },
    description: "Practical travel articles: first-timer itineraries, what a trip really costs per day, the best months to go and the mistakes to avoid, with personal tips.",
    alternates: { canonical: "/blog", types: { "application/rss+xml": "/blog/rss.xml" } },
    // no articles yet → keep the empty page out of Google until the first one is published
    ...(empty ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function BlogIndex() {
  const { posts, pages } = pageOfPosts(1) ?? { posts: [], pages: 1 };
  return <BlogList posts={posts} page={1} pages={pages} />;
}
