import type { Metadata } from "next";
import { getUser } from "@/lib/supabase/server";
import { PROFILE_TO_TIER, searchGuide } from "@/lib/guide/search";
import { Explorer } from "@/components/explore/Explorer";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Every /explore?add=… variant points Google at the plain /explore, and the variants themselves stay out of the index. */
export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const hasQuery = Object.keys(await searchParams).length > 0;
  return {
    // ranks for "my bucket list" and "bucket list" (weekly report, 24 Dec 2026); " · Bucketlist" comes from the layout
    title: "Build your bucket list & plan a trip",
    description: "Build your bucket list: pick countries and places, see the best months and cost per day, then plan a free day-by-day itinerary with every place checked.",
    alternates: { canonical: "/explore" },
    ...(hasQuery ? { robots: { index: false, follow: true } } : {}),
  };
}

/**
 * /explore?add=italy,france/paris  or  /explore?destination=Italy (from the map / old links).
 * Open to guests: they can plan freely and sign up when they hit "Build my itinerary" (?resume=1 brings the plan back).
 */
export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ add?: string; destination?: string }> }) {
  const { add, destination } = await searchParams;
  const { supabase, user } = await getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("budget_style").eq("user_id", user.id).maybeSingle()
    : { data: null };

  const ids = (add ?? "").split(",").filter(Boolean);
  if (destination) {
    const hit = searchGuide(destination, 1)[0];
    if (hit) ids.push(hit.id);
  }

  return (
    <Explorer
      initialIds={ids}
      defaultTier={PROFILE_TO_TIER[profile?.budget_style ?? "mid"] ?? "comfortable"}
      defaultCurrency={(user?.user_metadata?.currency as string | undefined) ?? null}
      signedIn={!!user}
    />
  );
}
