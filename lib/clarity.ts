/** Microsoft Clarity: on only when NEXT_PUBLIC_CLARITY_ID is set, and never on private pages. */
export const CLARITY_ID = (process.env.NEXT_PUBLIC_CLARITY_ID ?? "").trim();
export const clarityEnabled = (id = CLARITY_ID) => /^[a-z0-9]{6,20}$/i.test(id);

const PRIVATE = ["/admin", "/login", "/signup", "/account"];
/** Pages Clarity must never record: the admin area, sign-in, sign-up and the account pages. */
export const clarityBlocked = (path: string) => PRIVATE.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}?`));
