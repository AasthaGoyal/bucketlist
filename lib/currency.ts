/** Currencies offered in pickers. The user's preferred one is stored in their auth metadata (`currency`). */
export const CURRENCIES = ["USD", "EUR", "GBP", "NZD", "AUD", "INR", "CAD", "CHF", "JPY", "SGD", "AED"] as const;

export function isCurrency(c: unknown): c is (typeof CURRENCIES)[number] {
  return typeof c === "string" && (CURRENCIES as readonly string[]).includes(c);
}
