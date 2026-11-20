/**
 * Currencies offered in pickers: every one we can convert prices into (ECB reference rates via Frankfurter,
 * plus AED from our fixed table). The user's preferred one is stored in their auth metadata (`currency`).
 */
export const CURRENCIES = [
  "USD", "EUR", "GBP", "NZD", "AUD", "CAD", "CHF", "JPY", "SGD", "INR", "AED",
  "BGN", "BRL", "CNY", "CZK", "DKK", "HKD", "HUF", "IDR", "ILS", "ISK", "KRW", "MXN", "MYR", "NOK",
  "PHP", "PLN", "RON", "SEK", "THB", "TRY", "ZAR",
] as const;

export function isCurrency(c: unknown): c is (typeof CURRENCIES)[number] {
  return typeof c === "string" && (CURRENCIES as readonly string[]).includes(c);
}
