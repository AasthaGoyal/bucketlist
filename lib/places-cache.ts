/**
 * Two-level cache for Google Places text searches:
 *  1. in-memory (this server process, instant)
 *  2. Supabase `places_cache` table (shared, survives restarts)
 * Entries older than 30 days are re-checked (keeps the "fresh" promise while keeping Google costs down).
 * When a live search isn't allowed (daily cost cap reached), an older cached copy is served instead.
 * Any cache failure (e.g. table missing, called outside a request) silently falls through to a live search.
 */
export const CACHE_TTL_MS = 30 * 86_400_000;

type Entry<T> = { at: number; value: T };
const memory = new Map<string, Entry<unknown>>();

/** "  Rooftop   Bars in LISBON " → "rooftop bars in lisbon|10" */
export function cacheKey(query: string, maxResults: number) {
  return `${query.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim()}|${maxResults}`;
}

export function isFresh(fetchedAt: number, now = Date.now()) {
  return now - fetchedAt < CACHE_TTL_MS;
}

export async function db() {
  try {
    const { createClient } = await import("./supabase/server");
    return await createClient();
  } catch {
    return null; // not inside a request (tests/scripts)
  }
}

/**
 * `ttlMs` changes how long an entry counts as fresh (e.g. a day for prices).
 * `staleOn(err)`: when loading fails with an error this accepts, return an older cached copy if there is one.
 */
export async function cached<T>(
  key: string,
  load: () => Promise<T>,
  ttlMs = CACHE_TTL_MS,
  opts: { staleOn?: (err: unknown) => boolean } = {},
): Promise<T> {
  const fresh = (at: number) => Date.now() - at < ttlMs;
  const hit = memory.get(key);
  if (hit && fresh(hit.at)) return hit.value as T;
  let stale: { value: T } | null = hit ? { value: hit.value as T } : null;

  const supabase = await db();
  if (supabase) {
    try {
      const { data } = await supabase.from("places_cache").select("results, fetched_at").eq("query_key", key).maybeSingle();
      if (data && fresh(new Date(data.fetched_at).getTime())) {
        memory.set(key, { at: new Date(data.fetched_at).getTime(), value: data.results });
        return data.results as T;
      }
      if (data) stale = { value: data.results as T };
    } catch {
      /* fall through to live */
    }
  }

  let value: T;
  try {
    value = await load();
  } catch (err) {
    if (stale && opts.staleOn?.(err)) return stale.value;
    throw err;
  }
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
