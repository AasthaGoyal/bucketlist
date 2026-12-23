"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError, isEmail, safeNext, withNext } from "@/lib/auth-validation";
import { AuthShell } from "@/components/auth/AuthShell";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const notice =
    params.get("reset") === "1" ? "✅ Password updated. Log in with your new password."
    : params.get("deleted") === "1" ? "Your account and all its data have been deleted. Safe travels 👋"
    : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const addr = email.trim().toLowerCase();
    if (!isEmail(addr)) return setError("Enter a valid email address.");
    if (!password) return setError("Enter your password.");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: addr, password });
    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        // Signed up but never verified: send a fresh code and finish step 2.
        await supabase.auth.resend({ type: "signup", email: addr });
        router.push(withNext(`/verify?email=${encodeURIComponent(addr)}&resent=1`, safeNext(params.get("next"))));
        return;
      }
      setBusy(false);
      return setError(friendlyAuthError(error.message));
    }
    // One full page load: the server renders the signed-in page (and the nav in the layout) once.
    // router.push + router.refresh rendered it twice, a second NZ → Mumbai round trip on every login.
    window.location.assign(safeNext(params.get("next")) ?? "/home");
  }

  return (
    <AuthShell
      emoji="🧭"
      title="Welcome back"
      subtitle="Log in to your map and trips."
      footer={<>New here? <Link href={withNext("/signup", safeNext(params.get("next")))} className="font-semibold text-brand">Create an account</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {notice && <p className="rounded-xl bg-sea/10 p-3 text-sm text-sea">{notice}</p>}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label className="label" htmlFor="pw">Password</label>
            <Link href={`/forgot${email ? `?email=${encodeURIComponent(email)}` : ""}`} className="text-xs font-medium text-brand">Forgot password?</Link>
          </div>
          <input id="pw" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="text-sm text-pin-ink">{error}</p>}
        <button className="btn-cta w-full py-3 text-base" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
    </AuthShell>
  );
}
