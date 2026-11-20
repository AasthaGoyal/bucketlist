import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Fallback for email *links* (the app now uses email codes, but old emails may still contain links).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data } = await supabase.auth.getUser();
      const { data: profile } = await supabase.from("profiles").select("onboarded").eq("user_id", data.user!.id).single();
      return NextResponse.redirect(`${origin}${profile?.onboarded ? "/home" : "/onboarding"}`);
    }
  }
  return NextResponse.redirect(`${origin}/login`);
}
