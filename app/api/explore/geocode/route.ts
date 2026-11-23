import { NextResponse } from "next/server";

/** Fallback for places not in the built-in guide: Open-Meteo geocoding (free, no key). Open to guests too. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim();
  const country = sp.get("country")?.trim().toUpperCase(); // optional ISO2: only places in this country
  if (!q || q.length < 2) return NextResponse.json({ results: [] });

  const url =
    `https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=${encodeURIComponent(q)}` +
    (country && /^[A-Z]{2}$/.test(country) ? `&countryCode=${country}` : "");
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) return NextResponse.json({ results: [] });
  const json = (await res.json()) as {
    results?: { id: number; name: string; latitude: number; longitude: number; country?: string; country_code?: string; admin1?: string }[];
  };
  return NextResponse.json({
    results: (json.results ?? []).map((r) => ({
      id: `geo/${r.id}`,
      name: r.name,
      country: r.country ?? "",
      iso2: r.country_code ?? "",
      region: r.admin1 ?? "",
      lat: r.latitude,
      lng: r.longitude,
    })),
  });
}
