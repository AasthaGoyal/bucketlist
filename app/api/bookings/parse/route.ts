import { NextResponse } from "next/server";
import { ai, type BookingInput } from "@/lib/ai";
import { errorResponse, jsonError, requireUser } from "@/lib/api";

export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

/** Accepts multipart form: `text` (pasted email) and/or `file` (PDF or image). Returns parsed bookings for the user to confirm. */
export async function POST(req: Request) {
  const { supabase, user } = await requireUser();
  if (!user) return jsonError("Not signed in", 401);

  const form = await req.formData().catch(() => null);
  if (!form) return jsonError("Expected form data");
  const text = (form.get("text") as string | null)?.trim();
  const file = form.get("file") as File | null;
  const tripId = form.get("trip_id") as string | null;

  let input: BookingInput;
  let storagePath: string | null = null;

  if (file && file.size > 0) {
    if (file.size > MAX_BYTES) return jsonError("File is larger than 10 MB");
    const bytes = Buffer.from(await file.arrayBuffer());
    const base64 = bytes.toString("base64");
    if (file.type === "application/pdf") input = { kind: "pdf", base64 };
    else if ((IMAGE_TYPES as readonly string[]).includes(file.type))
      input = { kind: "image", base64, mediaType: file.type as (typeof IMAGE_TYPES)[number] };
    else return jsonError("Upload a PDF or an image (PNG, JPG, WEBP)");

    if (tripId) {
      storagePath = `${user.id}/${tripId}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage.from("bookings").upload(storagePath, bytes, { contentType: file.type });
      if (error) storagePath = null; // non-fatal: parsing still works
    }
  } else if (text) {
    if (text.length > 100_000) return jsonError("That email is too long. Paste just the booking part.");
    input = { kind: "text", text };
  } else {
    return jsonError("Paste the confirmation email or upload a file");
  }

  try {
    const bookings = await ai.extractBookings(input);
    return NextResponse.json({ bookings, raw_source_path: storagePath });
  } catch (err) {
    return errorResponse(err);
  }
}
