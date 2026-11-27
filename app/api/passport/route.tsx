import { jsonError, requireUser } from "@/lib/api";
import { buildPassport, type PassportRow } from "@/lib/passport";
import { PASSPORT_SIZES, displayFont, passportImage } from "@/lib/passport-image";

/** GET ?format=story|square → the signed-in traveller's passport as a PNG. */
export async function GET(req: Request) {
  const { supabase, user } = await requireUser();
  if (!user) return jsonError("Not signed in", 401);

  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "square" ? "square" : "story";

  const [{ data: rows }, { data: profile }, font] = await Promise.all([
    supabase.from("bucket_list_items").select("country_code, country_name, place_name, status").eq("user_id", user.id).order("created_at"),
    supabase.from("profiles").select("name").eq("user_id", user.id).maybeSingle(),
    displayFont(),
  ]);
  const p = buildPassport((rows ?? []) as PassportRow[], profile?.name ?? (user.user_metadata?.name as string | undefined), PASSPORT_SIZES[format].max);
  return passportImage(p, format, url.origin, font);
}
