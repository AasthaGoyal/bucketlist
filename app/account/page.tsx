import { getUser } from "@/lib/supabase/server";
import { AccountView } from "./AccountView";

export default async function AccountPage() {
  const { supabase, user } = await getUser();
  const uid = user!.id;
  const [{ data: profile }, { data: bucket }, { count: tripCount }] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", uid).maybeSingle(),
    supabase.from("bucket_list_items").select("status, place_name").eq("user_id", uid),
    supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", uid),
  ]);
  const countries = (bucket ?? []).filter((b) => !b.place_name);

  return (
    <AccountView
      email={user!.email ?? ""}
      joined={user!.created_at}
      hasPassword={!!user!.user_metadata?.has_password}
      currency={(user!.user_metadata?.currency as string | undefined) ?? null}
      profile={{
        name: profile?.name ?? "",
        home_country: profile?.home_country ?? "",
        traveler_types: profile?.traveler_types ?? [],
        interests: profile?.interests ?? [],
        pace: profile?.pace ?? "balanced",
        budget_style: profile?.budget_style ?? "mid",
        onboarded: !!profile?.onboarded,
      }}
      stats={{
        visited: countries.filter((c) => c.status === "visited").length,
        wanted: countries.filter((c) => c.status === "want").length,
        trips: tripCount ?? 0,
      }}
    />
  );
}
