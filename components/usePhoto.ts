"use client";
import { useEffect, useState } from "react";
import { countryByMapCode } from "@/lib/guide/search";
import { inspoPhoto } from "@/lib/inspiration";

const memo = new Map<string, string | null>();

/** Photo for a country (by map code) or a place: our curated photo when we have one, else a live Wikipedia photo. */
export function usePhoto(opts: { code?: string | null; name?: string | null; title?: string | null; width?: 500 | 960 | 1280 }) {
  const guide = opts.code ? countryByMapCode(opts.code) : null;
  const curated = !opts.title && guide ? inspoPhoto(guide.id, opts.width ?? 960)?.url ?? null : null;
  const country = curated ? "" : opts.name ?? guide?.name ?? "";
  const key = opts.title ?? country;
  const [live, setLive] = useState<string | null>(key ? memo.get(key) ?? null : null);

  useEffect(() => {
    if (curated || !key || memo.has(key)) return;
    let alive = true;
    // a country page's lead image is usually its flag, so try "Tourism in X" first
    const titles = opts.title ? [key] : [`Tourism in ${key}`, key];
    fetch(`/api/photos?${titles.map((t) => `title=${encodeURIComponent(t)}`).join("&")}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const url = (j?.photo?.small as string | undefined) ?? null;
        memo.set(key, url);
        if (alive) setLive(url);
      })
      .catch(() => memo.set(key, null));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, curated]);

  return curated ?? live;
}
