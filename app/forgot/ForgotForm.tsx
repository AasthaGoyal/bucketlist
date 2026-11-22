"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError, isCodeComplete, isEmail, passwordProblem } from "@/lib/auth-validation";
import { AuthShell } from "@/components/auth/AuthShell";
import { CodeInput } from "@/components/auth/CodeInput";

const RESEND_SECONDS = 60;

/**
 * Three steps: email → code → new password.
 * The code is checked on its own first. A code works only once, so if saving the password then fails
 * (e.g. it's the same as the old one), the person just picks another password: no second, failing code check.
 */
export function ForgotForm() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send(addr: string) {
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(addr);
    setBusy(false);
    if (error) {
      setError(friendlyAuthError(error.message));
      return false;
    }
    setCooldown(RESEND_SECONDS);
    return true;
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const addr = email.trim().toLowerCase();
    if (!isEmail(addr)) return setError("Enter a valid email address.");
    if (!(await send(addr))) return;
    setEmail(addr);
    setCode("");
    setStep("code"); // shown even if the email has no account, so we don't reveal who's registered
  }

  async function resend() {
    setError("");
    setCode("");
    if (await send(email)) setNote("New code sent. Use the code from this newest email.");
  }

  async function checkCode(token: string) {
    setBusy(true);
    setError("");
    setNote("");
    let { error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
    // some projects accept the same code as a plain email code
    if (error && /expired or is invalid/i.test(error.message)) ({ error } = await supabase.auth.verifyOtp({ email, token, type: "email" }));
    setBusy(false);
    if (error) {
      setCode("");
      return setError(friendlyAuthError(error.message));
    }
    setStep("password");
  }

  // check automatically once all digits are in
  useEffect(() => {
    if (step === "code" && isCodeComplete(code) && !busy) checkCode(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const problem = passwordProblem(pw);
    if (problem) return setError(problem);
    if (pw !== pw2) return setError("Passwords don't match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw, data: { has_password: true } });
    setBusy(false);
    if (error) return setError(friendlyAuthError(error.message));
    router.push("/home");
    router.refresh();
  }

  const subtitle =
    step === "email" ? "We'll email you a code." :
    step === "code" ? <>We sent a code to <b className="text-ink">{email}</b> (if it has an account).</> :
    "Code accepted ✅ Now choose a new password.";

  return (
    <AuthShell
      emoji="🔑"
      title="Reset your password"
      subtitle={subtitle}
      footer={<Link href="/login" className="font-semibold text-brand">← Back to log in</Link>}
    >
      {step === "email" && (
        <form onSubmit={sendCode} noValidate className="space-y-4">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {error && <p className="text-sm text-pin-ink">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Send me a code"}</button>
        </form>
      )}

      {step === "code" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (isCodeComplete(code)) checkCode(code);
          }}
          noValidate
          className="space-y-4"
        >
          <CodeInput value={code} onChange={setCode} disabled={busy} />
          {error && <p className="text-center text-sm text-pin-ink">{error}</p>}
          {note && !error && <p className="text-center text-sm text-sea">{note}</p>}
          <button className="btn-primary w-full" disabled={!isCodeComplete(code) || busy}>{busy ? "Checking…" : "Check code"}</button>
          <p className="rounded-[14px] bg-sun-tint px-3 py-2 text-center text-xs text-ink">
            📬 Can&apos;t find it? Check <b>Spam</b> or <b>Promotions</b>, or search your inbox for <b>&ldquo;Bucketlist&rdquo;</b>.
          </p>
          <p className="text-center text-sm text-muted">
            {cooldown > 0 ? (
              <span>Send a new code in {cooldown}s</span>
            ) : (
              <button type="button" onClick={resend} className="font-semibold text-brand">Send a new code</button>
            )}
            {" · "}
            <button type="button" className="text-muted underline-offset-2 hover:underline" onClick={() => { setStep("email"); setCode(""); setError(""); setNote(""); }}>
              Use a different email
            </button>
          </p>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={savePassword} noValidate className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pw">New password</label>
              <input id="pw" type="password" className="input" autoComplete="new-password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pw2">Confirm</label>
              <input id="pw2" type="password" className="input" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </div>
          </div>
          {error && <p className="text-sm text-pin-ink">{error}</p>}
          <button className="btn-cta w-full" disabled={busy}>{busy ? "Saving…" : "Set new password & log in"}</button>
        </form>
      )}
    </AuthShell>
  );
}
