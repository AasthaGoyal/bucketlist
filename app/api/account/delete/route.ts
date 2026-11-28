import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";

/** Permanently deletes the signed-in user's account, their booking files and all their data. */
export async function POST() {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  // booking files live at bookings/<user id>/<trip id>/<file>
  const bucket = supabase.storage.from("bookings");
  const { data: folders } = await bucket.list(user.id, { limit: 1000 });
  const paths: string[] = [];
  for (const f of folders ?? []) {
    if (f.id) {
      paths.push(`${user.id}/${f.name}`); // a file sitting directly in the user folder
      continue;
    }
    const { data: files } = await bucket.list(`${user.id}/${f.name}`, { limit: 1000 });
    for (const file of files ?? []) paths.push(`${user.id}/${f.name}/${file.name}`);
  }
  if (paths.length) await bucket.remove(paths);

  const { error } = await supabase.rpc("delete_my_account");
  if (error) return NextResponse.json({ error: "We couldn't delete your account. Please try again or use the Feedback button." }, { status: 500 });

  await supabase.auth.signOut().catch(() => {});
  return NextResponse.json({ ok: true });
}
