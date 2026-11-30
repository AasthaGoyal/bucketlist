"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError, isCodeComplete, isEmail, safeNext, withNext } from "@/lib/auth-validation";
import { AuthShell } from "@/components/auth/AuthShell";
import { CodeInput } from "@/components/auth/CodeInput";
import { track } from "@/lib/analytics";

const RESEND_SECONDS = 60;

export function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const email = (params.get("email") ?? "").toLowerCase();
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "checking" | "done">("idle");
  const [error, setError] = useState("");
  const [note, setNote] = useState(params.get("resent") === "1" ? "We've sent you a new code." : "");
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function verify(token: string) {
    setState("checking");
    setError("");
    let { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    // sign-up confirmation codes are sometimes only accepted as type "signup"
    if (error && /expired or is invalid/i.test(error.message)) ({ error } = await supabase.auth.verifyOtp({ email, token, type: "signup" }));
    if (error) {
      setState("idle");
      setCode("");
      return setError(friendlyAuthError(error.message));
    }
    setState("done");
    track("signup_completed", { method: "email" });
    setTimeout(() => {
      router.push(withNext("/onboarding", safeNext(params.get("next"))));
      router.refresh();
    }, 1200);
  }

  // auto-submit once all digits are in
  useEffect(() => {
    if (isCodeComplete(code) && state === "idle") verify(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function resend() {
    setError("");
    setNote("");
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error) return setError(friendlyAuthError(error.message));
    setNote("New code sent. Check your inbox (and spam).");
    setCooldown(RESEND_SECONDS);
  }

  if (!isEmail(email)) {
    return (
      <AuthShell emoji="🤔" title="Which email?" subtitle="Start by creating an account or logging in.">
        <div className="flex gap-2">
          <Link href="/signup" className="btn-primary flex-1">Sign up</Link>
          <Link href="/login" className="btn-ghost flex-1">Log in</Link>
        </div>
      </AuthShell>
    );
  }

  if (state === "done") {
    return (
      <AuthShell emoji="🎉" title="Account created!" subtitle="Your email is verified. Let's set up your travel vibe…">
        <p className="text-center text-sm text-muted">Taking you there now.</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      emoji="📬"
      title="Verify your email"
      subtitle={<>Step 2 of 2 · we sent a code to <b className="text-ink">{email}</b></>}
      footer={<>Wrong email? <Link href="/signup" className="font-semibold text-brand">Start again</Link></>}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isCodeComplete(code)) verify(code);
        }}
        className="space-y-5"
      >
        <CodeInput value={code} onChange={setCode} disabled={state === "checking"} />
        {error && <p className="text-center text-sm text-pin-ink">{error}</p>}
        {note && !error && <p className="text-center text-sm text-sea">{note}</p>}
        <button className="btn-cta w-full" disabled={!isCodeComplete(code) || state === "checking"}>
          {state === "checking" ? "Checking…" : "Verify & create account"}
        </button>
        <p className="rounded-[14px] bg-sun-tint px-3 py-2 text-center text-xs text-ink">
          📬 Can&apos;t find it? Check <b>Spam</b> or <b>Promotions</b>, or search your inbox for <b>&ldquo;Bucketlist&rdquo;</b>. It can take a minute.
        </p>
        <p className="text-center text-sm text-muted">
          Still nothing?{" "}
          {cooldown > 0 ? (
            <span>send a new code in {cooldown}s</span>
          ) : (
            <button type="button" onClick={resend} className="font-semibold text-brand">send a new code</button>
          )}
        </p>
      </form>
    </AuthShell>
  );
}
