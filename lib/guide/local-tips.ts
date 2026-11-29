/**
 * Aastha's own first-hand notes for city / region pages. Nothing shows on the site until a field is filled in.
 * Keys are "<country id>/<city slug>". Only write what you've seen yourself; no made-up experiences.
 *  - tip:   a short paragraph of your own advice
 *  - stay:  the areas you'd recommend staying in, and why
 *  - photo: a URL to your own photo (upload it to /public/tips/ and use "/tips/<file>.jpg")
 *  - photoAlt: describe the photo for screen readers
 */
export type LocalTip = { tip?: string; stay?: string; photo?: string; photoAlt?: string };

export const LOCAL_TIPS: Record<string, LocalTip> = {
  // AASTHA: add your own tip/photo here ↓ (New Zealand: your local advantage)
  "new-zealand/queenstown": {},
  "new-zealand/rotorua": {},
  "new-zealand/coromandel": {},
  "new-zealand/bay-of-islands": {},
  "new-zealand/abel-tasman": {},
  "new-zealand/milford-sound": {},
  "new-zealand/wellington": {},
  "new-zealand/auckland": {},
};

export function localTip(countryId: string, slug: string): LocalTip | null {
  const t = LOCAL_TIPS[`${countryId}/${slug}`];
  return t && (t.tip || t.stay || t.photo) ? t : null;
}
