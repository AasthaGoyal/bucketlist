import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { errorResponse, jsonError } from "@/lib/api";
import { checkFeedback } from "@/lib/feedback";

/** Saves a feedback note. Signing in is optional; signed-in notes carry the user's id and email. */
export async function POST(req: Request) {
  try {
    const checked = checkFeedback(await req.json().catch(() => null));
    if (checked === "spam") return NextResponse.json({ ok: true });
    if ("error" in checked) return jsonError(checked.error);

    const { supabase, user } = await getUser();
    const note = checked.ok;
    const { error } = await supabase.from("feedback").insert({
      ...note,
      user_id: user?.id ?? null,
      email: user?.email ?? note.email,
    });
    if (error) {
      console.error("[feedback]", error.message);
      return jsonError("Couldn't send that just now. Please try again.", 500);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
