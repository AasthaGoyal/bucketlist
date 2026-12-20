/**
 * Travel order for the "How many days do you need" route on /guides/<country>, kept apart from popularity:
 * `highlights` in destinations.ts stay in popularity order ("Top places to visit"), and this list only decides
 * the order the route's places are visited in, so the route never doubles back. The places and their days still
 * come from suggestedRoute(); a place missing here keeps its popularity position after the listed ones.
 *
 * Check with: node --no-warnings scripts/route-check.ts (flags routes over 25% longer than the shortest order).
 */
export const ROUTE_ORDER: Record<string, string[]> = {
  vietnam: ["Hanoi", "Sapa", "Ha Long Bay", "Hoi An", "Ho Chi Minh City"],
  "new-zealand": ["Bay of Islands", "Auckland", "Coromandel", "Rotorua", "Wellington", "Queenstown", "Milford Sound"],
  japan: ["Tokyo", "Hakone", "Kyoto", "Nara", "Osaka", "Hiroshima"],
  switzerland: ["Zurich", "Lucerne", "Interlaken", "Zermatt"],
  italy: ["Amalfi Coast", "Rome", "Florence", "Venice"],
  portugal: ["Porto", "Lisbon", "Sintra", "Algarve"],
  germany: ["Hamburg", "Berlin", "Munich", "Neuschwanstein"],
  greece: ["Athens", "Mykonos", "Santorini", "Crete"],
  croatia: ["Dubrovnik", "Hvar", "Split", "Plitvice Lakes"],
  morocco: ["Marrakech", "Sahara (Merzouga)", "Fes", "Chefchaouen"],
  canada: ["Montreal", "Toronto", "Banff", "Vancouver"],
  mexico: ["San Miguel de Allende", "Mexico City", "Oaxaca", "Tulum"],
  "south-africa": ["Cape Town", "Garden Route", "Kruger National Park"],
  belgium: ["Brussels", "Ghent", "Bruges"],
  france: ["Paris", "Lyon", "Provence", "Nice"],
  argentina: ["Buenos Aires", "Mendoza", "Patagonia"],
};

/** Puts route stops in travel order (stable: unlisted places keep their place after the listed ones). */
export function inTravelOrder<T extends { name: string }>(countryId: string, stops: T[]): T[] {
  const order = ROUTE_ORDER[countryId];
  if (!order) return stops;
  const rank = (name: string) => {
    const i = order.indexOf(name);
    return i < 0 ? order.length : i;
  };
  return stops.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s.name) - rank(b.s.name) || a.i - b.i).map((x) => x.s);
}
