/**
 * Saved sample of what the 20 Dec 2026 Ljubljana test fetched (names and rough coordinates from that trip),
 * so tests never call Google. The coast (Izola, Portorož) is ~100 km away; Lake Bled ~50 km.
 */
import type { VettedPlace } from "@/lib/places";

let n = 0;
export const vp = (name: string, type: string, lat: number, lng: number, extra: Partial<VettedPlace> = {}): VettedPlace => ({
  place_id: `lj${++n}`, name, address: `${name}, Slovenia`, lat, lng, rating: 4.6, review_count: 1200,
  price_level: null, type, opening_hours: [], latest_review_at: null, recent_review_snippets: [], ...extra,
});

export const LJUBLJANA = { lat: 46.0511, lng: 14.5051 };

export const ljubljanaFound = (): { place: VettedPlace; interest: string }[] => [
  { interest: "breakfast", place: vp("Cafe Čokl", "cafe", 46.0489, 14.5070) },
  { interest: "breakfast", place: vp("Le Petit Cafe", "cafe", 46.0465, 14.5018) },
  { interest: "breakfast", place: vp("Kavarna Rog", "cafe", 46.0551, 14.5110) },
  { interest: "local food", place: vp("Burek Olimpija", "restaurant", 46.0560, 14.5035) },
  { interest: "local food", place: vp("Gostilna Sokol", "restaurant", 46.0496, 14.5076) },
  { interest: "local food", place: vp("Odprta Kuhna", "restaurant", 46.0510, 14.5085) },
  { interest: "local food", place: vp("Klobasarna", "restaurant", 46.0502, 14.5079) },
  { interest: "history", place: vp("Ljubljana Castle", "castle", 46.0489, 14.5087, { review_count: 45900, rating: 4.4 }) },
  { interest: "history", place: vp("Dragon Bridge", "historical_landmark", 46.0521, 14.5103, { review_count: 24590 }) },
  { interest: "museums", place: vp("National Gallery of Slovenia", "museum", 46.0529, 14.5010) },
  { interest: "museums", place: vp("National Museum of Slovenia", "museum", 46.0525, 14.5019) },
  { interest: "architecture", place: vp("Triple Bridge", "historical_landmark", 46.0510, 14.5063, { rating: 4.7 }) },
  { interest: "architecture", place: vp("Nebotičnik", "tourist_attraction", 46.0518, 14.5031, { rating: 4.3 }) },
  { interest: "nature", place: vp("Tivoli Park", "park", 46.0545, 14.4960, { price_level: "PRICE_LEVEL_FREE" }) },
  { interest: "nature", place: vp("Park Špica", "park", 46.0420, 14.5100) },
  { interest: "sights", place: vp("Prešeren Square", "plaza", 46.0514, 14.5060) },
  // beaches: none in Ljubljana; the search returned the coast and a lake
  { interest: "beaches", place: vp("Svetilnik Beach Izola", "beach", 45.5397, 13.6604, { review_count: 2100 }) },
  { interest: "beaches", place: vp("Portorož Beach Central", "beach", 45.5144, 13.5906, { review_count: 9800 }) },
  { interest: "beaches", place: vp("Velenje beach", "beach", 46.3630, 15.1104) },
  { interest: "local food", place: vp("Ondori Street Food", "restaurant", 45.5390, 13.6610) },
  { interest: "local food", place: vp("BP TASTE - Gourmet Street Food", "restaurant", 45.5150, 13.5920) },
];

/** Nice: the beaches are in town, so they must stay in the plan. */
export const NICE = { lat: 43.7102, lng: 7.262 };
export const niceFound = (): { place: VettedPlace; interest: string }[] => [
  { interest: "breakfast", place: vp("Café de Turin", "cafe", 43.7006, 7.2795) },
  { interest: "local food", place: vp("Chez Pipo", "restaurant", 43.6995, 7.2870) },
  { interest: "local food", place: vp("Lou Pilha Leva", "restaurant", 43.6975, 7.2757) },
  { interest: "beaches", place: vp("Castel Plage", "beach", 43.6947, 7.2797, { review_count: 2500 }) },
  { interest: "beaches", place: vp("Plage Beau Rivage", "beach", 43.6950, 7.2700) },
  { interest: "sights", place: vp("Colline du Château", "park", 43.6952, 7.2808) },
  { interest: "museums", place: vp("Musée Matisse", "museum", 43.7195, 7.2760) },
  { interest: "sights", place: vp("Promenade des Anglais", "tourist_attraction", 43.6951, 7.2650) },
];
