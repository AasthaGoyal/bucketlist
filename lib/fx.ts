/**
 * USD → other currency, using ECB reference rates from Frankfurter (free, no key).
 * Cached in memory for a day; falls back to a small fixed table (rounded, approximate).
 */
const FX_URL = "https://api.frankfurter.dev/v1/latest?from=USD";
const DAY = 86_400_000;

export const FALLBACK_RATES: Record<string, number> = {
  USD: 1, EUR: 0.9, GBP: 0.76, CHF: 0.84, INR: 94, AUD: 1.47, CAD: 1.43, JPY: 160, SGD: 1.29, AED: 3.67,
  NZD: 1.81, THB: 34, ZAR: 17, MXN: 18.6, BRL: 5.7, SEK: 10, NOK: 9.6, DKK: 6.8, PLN: 4, CZK: 22, HUF: 330, TRY: 50,
  BGN: 1.76, CNY: 7.2, HKD: 7.8, IDR: 16500, ILS: 3.7, ISK: 138, KRW: 1400, MYR: 4.4, PHP: 58, RON: 4.6,
};

let cache: { at: number; rates: Record<string, number> } | null = null;

export async function usdRates(): Promise<Record<string, number>> {
  if (cache && Date.now() - cache.at < DAY) return cache.rates;
  try {
    const res = await fetch(FX_URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as { rates: Record<string, number> };
    cache = { at: Date.now(), rates: { ...FALLBACK_RATES, ...json.rates, USD: 1 } };
    return cache.rates;
  } catch {
    return FALLBACK_RATES;
  }
}

export function convertUsd(amountUsd: number, rate: number) {
  const v = amountUsd * rate;
  // friendly rounding: 87 → 85, 1234 → 1230, 94250 → 94000
  const step = v < 100 ? 5 : v < 1000 ? 10 : v < 10000 ? 50 : v < 100000 ? 500 : 5000;
  return Math.round(v / step) * step;
}
