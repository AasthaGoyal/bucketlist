"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { CURRENCIES } from "@/lib/currency";
import { allCountries, currencyForCountry } from "@/lib/countries";
import { friendlyAuthError, validateSignup, type FieldErrors, type SignupInput } from "@/lib/auth-validation";
import { AuthShell, FieldError } from "@/components/auth/AuthShell";

export default function SignupPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [f, setF] = useState<SignupInput>({
    name: "", email: "", password: "", confirm: "", homeCountry: "", currency: "USD", acceptTerms: false,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<React.ReactNode>("");
  const set = <K extends keyof SignupInput>(k: K, v: SignupInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const countries = useMemo(() => allCountries(), []);
  // home country fills in the currency, until the person picks a currency themselves
  const [currencyTouched, setCurrencyTouched] = useState(false);
  const [currencyNote, setCurrencyNote] = useState("");
  function setHome(v: string) {
    set("homeCountry", v);
    if (currencyTouched) return;
    const r = currencyForCountry(v);
    if (!r.native) return setCurrencyNote("");
    set("currency", r.currency);
    setCurrencyNote(r.supported ? "" : `We can't show prices in ${r.native} yet, so we'll use USD. You can change it.`);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const errs = validateSignup(f);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    const email = f.email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: f.password,
      options: {
        data: {
          name: f.name.trim(),
          home_country: f.homeCountry.trim(),
          currency: f.currency,
          has_password: true,
          accepted_terms_at: new Date().toISOString(),
        },
      },
    });
    setBusy(false);

    if (error) return setFormError(friendlyAuthError(error.message));
    // Supabase returns a user with no identities when the email already belongs to a VERIFIED account.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      return setFormError(
        <>
          That email already has an account.{" "}
          <Link href={`/login?email=${encodeURIComponent(email)}`} className="font-semibold underline">Log in</Link> or{" "}
          <Link href={`/forgot?email=${encodeURIComponent(email)}`} className="font-semibold underline">reset your password</Link>.
        </>,
      );
    }
    if (data.session) {
      // Email confirmation is switched off in Supabase: the account is ready straight away.
      router.push("/onboarding");
      router.refresh();
      return;
    }
    router.push(`/verify?email=${encodeURIComponent(email)}`);
  }

  return (
    <AuthShell
      emoji="✈️"
      title="Create your account"
      subtitle="Step 1 of 2 · then we'll email you a code to verify it's you"
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-brand">Log in</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" className="input" autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} />
          <FieldError msg={errors.name} />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
          <FieldError msg={errors.email} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pw">Password</label>
            <input id="pw" type="password" className="input" autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} />
            <FieldError msg={errors.password} />
          </div>
          <div>
            <label className="label" htmlFor="pw2">Confirm password</label>
            <input id="pw2" type="password" className="input" autoComplete="new-password" value={f.confirm} onChange={(e) => set("confirm", e.target.value)} />
            <FieldError msg={errors.confirm} />
          </div>
        </div>
        <p className="-mt-2 text-xs text-muted">8+ characters with at least one letter and one number.</p>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
          <div>
            <label className="label" htmlFor="home">Home country</label>
            <input id="home" className="input" list="signup-countries" autoComplete="country-name" placeholder="e.g. New Zealand" value={f.homeCountry} onChange={(e) => setHome(e.target.value)} />
            <datalist id="signup-countries">
              {countries.map((c) => <option key={c.iso2} value={c.name} />)}
            </datalist>
            <FieldError msg={errors.homeCountry} />
          </div>
          <div>
            <label className="label" htmlFor="cur">Currency</label>
            <select
              id="cur"
              className="input"
              value={f.currency}
              onChange={(e) => {
                setCurrencyTouched(true);
                setCurrencyNote("");
                set("currency", e.target.value);
              }}
            >
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          {currencyNote && <p className="text-xs text-muted sm:col-span-2">{currencyNote}</p>}
        </div>
        <label className={clsx("flex items-start gap-3 rounded-xl border p-3 text-sm", errors.acceptTerms ? "border-pin" : "border-line")}>
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--brand)]" checked={f.acceptTerms} onChange={(e) => set("acceptTerms", e.target.checked)} />
          <span>
            I agree to the <Link href="/terms" target="_blank" className="font-medium text-brand underline">Terms</Link> and{" "}
            <Link href="/privacy" target="_blank" className="font-medium text-brand underline">Privacy Policy</Link>.
          </span>
        </label>
        <FieldError msg={errors.acceptTerms} />

        {formError && <p className="rounded-[14px] bg-pin-tint p-3 text-sm text-pin-ink">{formError}</p>}
        <button className="btn-cta w-full py-3 text-base" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
    </AuthShell>
  );
}
