"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Add countries to the bucket list ("want") from Home. Tracks which codes are on the list. */
export function useBucket(initial: string[]) {
  const [codes, setCodes] = useState(() => new Set(initial));
  const [busy, setBusy] = useState<string | null>(null);

  async function add(code: string, name: string) {
    if (codes.has(code)) return;
    setBusy(code);
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user) {
      const { error } = await supabase.from("bucket_list_items").insert({ user_id: auth.user.id, country_code: code, country_name: name, status: "want" });
      if (!error) setCodes((s) => new Set(s).add(code));
    }
    setBusy(null);
  }
  return { has: (code: string) => codes.has(code), add, busy };
}
