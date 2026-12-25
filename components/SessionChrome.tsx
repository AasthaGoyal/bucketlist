"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { markSignedIn } from "@/lib/session-signal";
import { Nav } from "@/components/Nav";
import { FeedbackButton } from "@/components/FeedbackButton";

type Who = { name: string | null; email: string | null };
const NAME_KEY = "bl-name";

/**
 * The parts of every page that depend on who is signed in: the nav and the feedback button. The page HTML is the
 * same for everyone (so it can be cached); the nav is in it but hidden by CSS unless the <head> script found a
 * session cookie (lib/session-signal.ts). Here we read the real session from the browser (no network call), fill in
 * the name, and keep the mark in step with signing in and out.
 */
export function SessionChrome({ blog }: { blog: boolean }) {
  const [who, setWho] = useState<Who | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let alive = true;

    async function show(user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) {
      if (!alive) return;
      markSignedIn(!!user);
      if (!user) {
        setWho(null);
        return;
      }
      const remembered = localStorage.getItem(NAME_KEY);
      setWho({ name: remembered || (user.user_metadata?.name as string | undefined) || null, email: user.email ?? null });
      const { data } = await supabase.from("profiles").select("name").eq("user_id", user.id).maybeSingle();
      if (!alive || !data?.name) return;
      localStorage.setItem(NAME_KEY, data.name);
      setWho({ name: data.name, email: user.email ?? null });
    }

    supabase.auth.getSession().then(({ data }) => show(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") localStorage.removeItem(NAME_KEY);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") show(session?.user ?? null);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return (
    <>
      {/* display:contents keeps the sticky header and fixed tab bar working as if this wrapper weren't there */}
      <div className="hidden signed-in:contents">
        <Nav name={who?.name ?? null} email={who?.email ?? null} blog={blog} />
      </div>
      <FeedbackButton signedIn={!!who} />
    </>
  );
}
