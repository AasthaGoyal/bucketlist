"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CURRENCIES } from "@/lib/currency";
import { currencyForCountry } from "@/lib/countries";
import { CountryInput } from "@/components/forms/CountryInput";
import { TYPE_LABELS } from "@/lib/quiz";
import { initials } from "@/components/Nav";
import { SkyHero } from "@/components/SkyHero";

type Profile = {
  name: string;
  home_country: string;
  traveler_types: string[];
  interests: string[];
  pace: string;
  budget_style: string;
  onboarded: boolean;
};

const PACE: Record<string, string> = { slow: "🐢 Slow", balanced: "🚶 Balanced", packed: "🏃 Packed" };
const BUDGET: Record<string, string> = { shoestring: "🎒 Backpacker", mid: "💳 Comfortable", luxury: "💎 Luxury" };

export function AccountView({ email, joined, hasPassword, currency: initialCurrency, profile, stats }: {
  email: string;
  joined: string;
  hasPassword: boolean;
  currency: string | null;
  profile: Profile;
  stats: { visited: number; wanted: number; trips: number };
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [name, setName] = useState(profile.name);
  const [home, setHome] = useState(profile.home_country);
  const [currencyTouched, setCurrencyTouched] = useState(false);
  const [currencyNote, setCurrencyNote] = useState("");
  /** A new home country suggests its currency (unless you've just picked one yourself). */
  function changeHome(v: string) {
    setHome(v);
    if (currencyTouched) return;
    const r = currencyForCountry(v);
    if (!r.native || r.currency === currency) return;
    setCurrency(r.currency);
    setCurrencyNote(r.supported ? `Switched to ${r.currency} for your new home country. Change it if you prefer.` : `We can't show prices in ${r.native} yet, so we'll use USD.`);
  }
  const [currency, setCurrency] = useState(initialCurrency ?? "USD");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [passwordSet, setPasswordSet] = useState(hasPassword);

  const [delOpen, setDelOpen] = useState(false);
  const [delWord, setDelWord] = useState("");
  const [delBusy, setDelBusy] = useState(false);
  const [delMsg, setDelMsg] = useState("");


  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const { data: auth } = await supabase.auth.getUser();
    const [p, u] = await Promise.all([
      supabase
        .from("profiles")
        .upsert(
          { user_id: auth.user!.id, name: name.trim() || null, home_country: home.trim() || null, updated_at: new Date().toISOString() },
          { onConflict: "user_id" },
        ),
      supabase.auth.updateUser({ data: { currency } }),
    ]);
    setSaving(false);
    const err = p.error ?? u.error;
    setMsg(err ? { ok: false, text: err.message } : { ok: true, text: "✅ Saved" });
    if (!err) router.refresh(); // update the name/initials in the top bar
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    if (pw.length < 8) return setPwMsg({ ok: false, text: "Use at least 8 characters." });
    if (pw !== pw2) return setPwMsg({ ok: false, text: "The two passwords don't match." });
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw, data: { has_password: true } });
    setPwBusy(false);
    if (error) {
      const reauth = /reauth|recent/i.test(error.message);
      return setPwMsg({
        ok: false,
        text: reauth ? "For safety, please sign out and back in, then set your password again." : error.message,
      });
    }
    setPw("");
    setPw2("");
    setPasswordSet(true);
    setPwMsg({ ok: true, text: "✅ Password saved. You can now sign in with email + password." });
  }

  async function deleteAccount() {
    setDelBusy(true);
    setDelMsg("");
    const res = await fetch("/api/account/delete", { method: "POST" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setDelBusy(false);
      return setDelMsg(body.error ?? "Something went wrong. Please try again.");
    }
    await supabase.auth.signOut().catch(() => {});
    router.push("/login?deleted=1");
    router.refresh();
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <SkyHero className="pb-10 pt-8">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-5">
          <div className="grid h-24 w-24 place-items-center rounded-full border-4 border-white bg-sun font-display text-4xl font-semibold text-on-sun shadow-md">{initials(name, email)}</div>
          <div className="min-w-0">
            <h1 className="font-display text-5xl font-semibold text-brand">{name || "Your account"}</h1>
            <p className="font-medium text-brand">{email}</p>
            <p className="mt-1 inline-flex rounded-full bg-white/85 px-3 py-0.5 text-xs font-semibold text-sea">
              ● Signed in · member since {new Date(joined).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
            </p>
          </div>
        </div>
        <div className="mx-auto mt-6 grid max-w-3xl grid-cols-3 gap-3">
          <Stat href="/map" value={stats.visited} label="countries visited" dot="var(--leaf)" />
          <Stat href="/map" value={stats.wanted} label="on your bucket list" dot="var(--sun)" />
          <Stat href="/trips" value={stats.trips} label={stats.trips === 1 ? "trip planned" : "trips planned"} dot="var(--brand)" />
        </div>
      </SkyHero>

      <div className="mx-auto max-w-3xl space-y-6">
      {/* details */}
      <form onSubmit={saveDetails} className="card space-y-4 p-5">
        <h2 className="font-display text-2xl font-semibold text-brand">👤 Your details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="name">Name</label>
            <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="What should we call you?" />
          </div>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="input opacity-70" value={email} readOnly />
            <p className="mt-1 text-xs font-medium text-sea">✓ Verified</p>
          </div>
          <div>
            <label className="label" htmlFor="home">Home country</label>
            <CountryInput id="home" value={home} onChange={changeHome} />
          </div>
          <div>
            <label className="label" htmlFor="cur">Preferred currency</label>
            <select
              id="cur"
              className="input"
              value={currency}
              onChange={(e) => {
                setCurrencyTouched(true);
                setCurrencyNote("");
                setCurrency(e.target.value);
              }}
            >
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <p className="mt-1 text-xs text-muted">{currencyNote || "Budgets and new trips use this by default."}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="btn-primary" disabled={saving}>{saving ? "Saving…" : "Save details"}</button>
          {msg && <span className={msg.ok ? "text-sm text-sea" : "text-sm text-pin-ink"}>{msg.text}</span>}
        </div>
      </form>

      {/* vibe */}
      <section className="card p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-brand">✨ Your travel vibe</h2>
          <Link href="/onboarding" className="btn-ghost px-4 py-1.5">Edit my vibe</Link>
        </div>
        {profile.onboarded ? (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              {profile.traveler_types.map((t) => (
                <span key={t} className="rounded-full bg-brand/10 px-3 py-1 text-sm font-semibold text-brand">{TYPE_LABELS[t] ?? t}</span>
              ))}
              <span className="rounded-full bg-surface-2 px-3 py-1 text-sm">{PACE[profile.pace] ?? profile.pace} pace</span>
              <span className="rounded-full bg-surface-2 px-3 py-1 text-sm">{BUDGET[profile.budget_style] ?? profile.budget_style}</span>
            </div>
            {profile.interests.length > 0 && (
              <p className="mt-3 text-sm text-muted">
                <span className="font-medium text-ink">Into:</span> {profile.interests.join(" · ")}
              </p>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">You haven&apos;t taken the vibe quiz yet. It takes a minute and makes every itinerary fit you.</p>
        )}
      </section>

      {/* password */}
      <form onSubmit={savePassword} className="card space-y-4 p-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-brand">🔒 {passwordSet ? "Change password" : "Set a password"}</h2>
          <p className="mt-1 text-sm text-muted">
            {passwordSet
              ? "Pick a new password for signing in with email + password."
              : "You currently sign in with an email link. Add a password to sign in instantly, without waiting for an email."}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pw">New password</label>
            <input id="pw" type="password" autoComplete="new-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required />
          </div>
          <div>
            <label className="label" htmlFor="pw2">Repeat password</label>
            <input id="pw2" type="password" autoComplete="new-password" className="input" value={pw2} onChange={(e) => setPw2(e.target.value)} minLength={8} required />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="btn-primary" disabled={pwBusy}>{pwBusy ? "Saving…" : passwordSet ? "Change password" : "Set password"}</button>
          {pwMsg && <span className={pwMsg.ok ? "text-sm text-sea" : "text-sm text-pin-ink"}>{pwMsg.text}</span>}
        </div>
      </form>

      <div className="flex justify-end">
        <button onClick={signOut} className="btn-ghost">↩ Sign out</button>
      </div>

      {/* delete account */}
      <section className="card space-y-3 p-5">
        <h2 className="font-display text-2xl font-semibold text-brand">🗑️ Delete my account</h2>
        <p className="text-sm text-muted">
          This permanently deletes your account, bucket list, trips, itineraries and uploaded bookings. It can&apos;t be undone.
        </p>
        {!delOpen ? (
          <button type="button" onClick={() => setDelOpen(true)} className="btn-ghost text-pin-ink">Delete my account…</button>
        ) : (
          <div className="space-y-3">
            <label className="label" htmlFor="del">Type DELETE to confirm</label>
            <input id="del" className="input" value={delWord} onChange={(e) => setDelWord(e.target.value)} autoComplete="off" autoCapitalize="characters" />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={deleteAccount}
                disabled={delBusy || delWord.trim().toUpperCase() !== "DELETE"}
                className="btn rounded-full bg-pin text-white"
              >
                {delBusy ? "Deleting…" : "Delete forever"}
              </button>
              <button type="button" onClick={() => { setDelOpen(false); setDelWord(""); setDelMsg(""); }} className="btn-ghost">Keep my account</button>
            </div>
            {delMsg && <p className="text-sm text-pin-ink">{delMsg}</p>}
          </div>
        )}
      </section>
      </div>
    </div>
  );
}

function Stat({ href, value, label, dot }: { href: string; value: number; label: string; dot: string }) {
  return (
    <Link href={href} className="rounded-[20px] bg-white/90 p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md">
      <div className="font-display text-4xl font-semibold text-brand">{value}</div>
      <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-muted">
        <i className="inline-block h-2 w-2 rounded-full" style={{ background: dot }} />
        {label}
      </div>
    </Link>
  );
}
