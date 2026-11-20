/**
 * Two-level cache for Google Places text searches:
 *  1. in-memory (this server process, instant)
 *  2. Supabase `places_cache` table (shared, survives restarts)
 * Entries older than 7 days are ignored so places are re-checked weekly (keeps the "fresh" promise).
 * Any cache failure (e.g. table missing, called outside a request) silently falls through to a live search.
 */
export const CACHE_TTL_MS = 7 * 86_400_000;

type Entry<T> = { at: number; value: T };
const memory = new Map<string, Entry<unknown>>();

/** "  Rooftop   Bars in LISBON " → "rooftop bars in lisbon|10" */
export function cacheKey(query: string, maxResults: number) {
  return `${query.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim()}|${maxResults}`;
}

export function isFresh(fetchedAt: number, now = Date.now()) {
  return now - fetchedAt < CACHE_TTL_MS;
}

async function db() {
  try {
    const { createClient } = await import("./supabase/server");
    return await createClient();
  } catch {
    return null; // not inside a request (tests/scripts)
  }
}

/** `ttlMs` shortens the default week, e.g. a day for prices. */
export async function cached<T>(key: string, load: () => Promise<T>, ttlMs = CACHE_TTL_MS): Promise<T> {
  const fresh = (at: number) => Date.now() - at < ttlMs;
  const hit = memory.get(key);
  if (hit && fresh(hit.at)) return hit.value as T;

  const supabase = await db();
  if (supabase) {
    try {
      const { data } = await supabase.from("places_cache").select("results, fetched_at").eq("query_key", key).maybeSingle();
      if (data && fresh(new Date(data.fetched_at).getTime())) {
        memory.set(key, { at: new Date(data.fetched_at).getTime(), value: data.results });
        return data.results as T;
      }
    } catch {
      /* fall through to live */
    }
  }

  const value = await load();
  memory.set(key, { at: Date.now(), value });
  if (supabase) {
    // fire-and-forget; never block the user on a cache write
    void supabase
      .from("places_cache")
      .upsert({ query_key: key, results: value as object, fetched_at: new Date().toISOString() })
      .then(() => undefined, () => undefined);
  }
  return value;
}
