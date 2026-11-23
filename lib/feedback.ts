/** Feedback notes: shared by the button (browser) and the API route (server). */
export const MOODS = [
  { id: "love", emoji: "😍", label: "Love it" },
  { id: "good", emoji: "🙂", label: "Good" },
  { id: "confusing", emoji: "😕", label: "Confusing" },
  { id: "bug", emoji: "🐞", label: "Bug" },
] as const;

export type Mood = (typeof MOODS)[number]["id"];
export const MAX_MESSAGE = 2000;

export type FeedbackInput = { mood: Mood; message: string; page: string | null; email: string | null };

/** Checks a note. Returns the cleaned note, an error to show, or "spam" (honeypot filled: pretend it worked). */
export function checkFeedback(body: unknown): { ok: FeedbackInput } | { error: string } | "spam" {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.website === "string" && b.website.trim()) return "spam";
  if (!MOODS.some((m) => m.id === b.mood)) return { error: "Pick how it's going." };
  const message = typeof b.message === "string" ? b.message.trim() : "";
  if (!message) return { error: "Write a few words first." };
  if (message.length > MAX_MESSAGE) return { error: `Keep it under ${MAX_MESSAGE} characters.` };
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return { error: "That email doesn't look right (or leave it empty)." };
  const page = typeof b.page === "string" && b.page.startsWith("/") ? b.page.split(/[?#]/)[0].slice(0, 200) : null;
  return { ok: { mood: b.mood as Mood, message, page, email: email || null } };
}
