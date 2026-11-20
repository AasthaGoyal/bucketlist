import { getUser } from "@/lib/supabase/server";
import { answersFromProfile } from "@/lib/quiz";
import { Quiz } from "./Quiz";

export default async function OnboardingPage() {
  const { supabase, user } = await getUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("user_id", user!.id).single();
  return <Quiz initial={profile?.onboarded ? answersFromProfile(profile) : {}} returning={!!profile?.onboarded} />;
}
