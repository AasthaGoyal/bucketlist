/** Sign-up / password form checks (pure, shared by pages and tests). */

export type SignupInput = {
  name: string;
  email: string;
  password: string;
  confirm: string;
  homeCountry: string;
  currency: string;
  acceptTerms: boolean;
};

export type FieldErrors = Partial<Record<keyof SignupInput, string>>;

export const MIN_PASSWORD = 8;

export function isEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}

export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Use at least one letter and one number.";
  return null;
}

export function validateSignup(v: SignupInput): FieldErrors {
  const e: FieldErrors = {};
  if (!v.name.trim()) e.name = "Tell us your name.";
  if (!isEmail(v.email)) e.email = "Enter a valid email address.";
  const pw = passwordProblem(v.password);
  if (pw) e.password = pw;
  else if (v.password !== v.confirm) e.confirm = "Passwords don't match.";
  if (!v.homeCountry.trim()) e.homeCountry = "Choose your home country.";
  if (!v.currency) e.currency = "Choose a currency.";
  if (!v.acceptTerms) e.acceptTerms = "Please accept the terms to continue.";
  return e;
}

/**
 * Length of the email codes. Must match Supabase → Authentication → Providers → Email → "Email OTP Length"
 * (this project sends 8). Override with NEXT_PUBLIC_OTP_LENGTH if that setting changes.
 */
export const OTP_LENGTH = Number(process.env.NEXT_PUBLIC_OTP_LENGTH) || 8;

/** Codes are digits only (Supabase allows 6–10). */
export function cleanCode(raw: string) {
  return raw.replace(/\D/g, "").slice(0, 10);
}

export function isCodeComplete(code: string, length = OTP_LENGTH) {
  return code.length >= length;
}

/** Turn Supabase auth errors into plain-language messages. */
export function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Wrong email or password.";
  if (/email not confirmed/i.test(message)) return "Your email isn't verified yet. We've sent you a new code.";
  // Supabase says "Token has expired or is invalid" for BOTH wrong and old codes, so don't claim it's expired
  if (/expired or is invalid/i.test(message)) return "That code didn't work. Use the code from the newest email (older ones stop working when a new one is sent), or tap “Send a new code”.";
  if (/token has expired|otp.*expired|expired/i.test(message)) return "That code has expired. Tap “Send a new code”.";
  if (/invalid.*(token|otp)|token.*invalid/i.test(message)) return "That code isn't right. Check the latest email and try again.";
  if (/email rate limit/i.test(message))
    return "The app has hit its email limit for this hour (Supabase's built-in sender allows only a few). Try again later, or ask the app owner to connect Brevo.";
  if (/rate limit|too many|security purposes/i.test(message)) return "Too many attempts. Please wait a minute and try again.";
  if (/already registered|already exists/i.test(message)) return "That email already has an account. Log in instead.";
  if (/different from the old password|same.*password/i.test(message)) return "That's your current password. Choose a different one.";
  if (/password should be|weak password/i.test(message)) return "Choose a stronger password (8+ characters, letters and numbers).";
  return message;
}

/**
 * Where to go after sign-up / log-in. Only same-site paths ("/explore?add=japan"): never "//evil.com",
 * "/\\evil.com" or full URLs, so the link can't send people to another site.
 */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 300) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  if (/[\r\n\t]/.test(raw)) return null;
  return raw;
}

/** Adds ?next=… (or &next=…) to a path when there's somewhere to go afterwards. */
export function withNext(path: string, next: string | null | undefined) {
  const n = safeNext(next);
  return n ? `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(n)}` : path;
}

/** The ?next= of the current page (browser only). */
export function nextFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  return safeNext(new URLSearchParams(window.location.search).get("next"));
}
