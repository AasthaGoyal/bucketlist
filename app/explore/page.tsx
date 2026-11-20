import { getUser } from "@/lib/supabase/server";
import { PROFILE_TO_TIER, searchGuide } from "@/lib/guide/search";
import { Explorer } from "@/components/explore/Explorer";

/** /explore?add=italy,france/paris  or  /explore?destination=Italy (from the map / old links) */
export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ add?: string; destination?: string }> }) {
  const { add, destination } = await searchParams;
  const { supabase, user } = await getUser();
  const { data: profile } = await supabase.from("profiles").select("budget_style").eq("user_id", user!.id).maybeSingle();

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
    />
  );
}
