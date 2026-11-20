"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError, isCodeComplete, isEmail, passwordProblem } from "@/lib/auth-validation";
import { AuthShell } from "@/components/auth/AuthShell";
import { CodeInput } from "@/components/auth/CodeInput";

export function ForgotForm() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const addr = email.trim().toLowerCase();
    if (!isEmail(addr)) return setError("Enter a valid email address.");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(addr);
    setBusy(false);
    if (error) return setError(friendlyAuthError(error.message));
    setEmail(addr);
    setStep("code"); // shown even if the email has no account, so we don't reveal who's registered
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!isCodeComplete(code)) return setError("Enter the code from the email.");
    const problem = passwordProblem(pw);
    if (problem) return setError(problem);
    if (pw !== pw2) return setError("Passwords don't match.");
    setBusy(true);
    const { error: vErr } = await supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (vErr) {
      setBusy(false);
      return setError(friendlyAuthError(vErr.message));
    }
    const { error: uErr } = await supabase.auth.updateUser({ password: pw, data: { has_password: true } });
    if (uErr) {
      setBusy(false);
      return setError(friendlyAuthError(uErr.message));
    }
    router.push("/home");
    router.refresh();
  }

  return (
    <AuthShell
      emoji="🔑"
      title="Reset your password"
      subtitle={step === "email" ? "We'll email you a code." : <>We sent a code to <b className="text-ink">{email}</b> (if it has an account).</>}
      footer={<Link href="/login" className="font-semibold text-brand">← Back to log in</Link>}
    >
      {step === "email" ? (
        <form onSubmit={sendCode} noValidate className="space-y-4">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {error && <p className="text-sm text-pin-ink">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Send me a code"}</button>
        </form>
      ) : (
        <form onSubmit={reset} noValidate className="space-y-4">
          <CodeInput value={code} onChange={setCode} disabled={busy} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pw">New password</label>
              <input id="pw" type="password" className="input" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pw2">Confirm</label>
              <input id="pw2" type="password" className="input" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </div>
          </div>
          {error && <p className="text-sm text-pin-ink">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving…" : "Set new password & log in"}</button>
          <button type="button" className="w-full text-sm text-muted" onClick={() => { setStep("email"); setCode(""); setError(""); }}>
            Use a different email / send again
          </button>
        </form>
      )}
    </AuthShell>
  );
}
