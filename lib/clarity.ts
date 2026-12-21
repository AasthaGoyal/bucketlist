/**
 * Microsoft Clarity: on only when the CLARITY_ID environment variable is set, and never on private pages.
 * Read on the server (the root layout passes it to the Clarity component), so it needs no NEXT_PUBLIC_ prefix.
 * The project ID isn't secret: it ends up in the clarity.ms script URL in every visitor's browser.
 */
export const isClarityId = (id: string) => /^[a-z0-9]{6,20}$/i.test(id);

/** Server only: the project ID, or null when Clarity is switched off. */
export function clarityId(): string | null {
  const id = (process.env.CLARITY_ID ?? "").trim();
  return isClarityId(id) ? id : null;
}

export const clarityEnabled = () => clarityId() !== null;

const PRIVATE = ["/admin", "/login", "/signup", "/account"];
/** Pages Clarity must never record: the admin area, sign-in, sign-up and the account pages. */
export const clarityBlocked = (path: string) => PRIVATE.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}?`));
