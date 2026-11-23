"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { QUIZ, TYPE_LABELS, profileFromAnswers } from "@/lib/quiz";
import { createClient } from "@/lib/supabase/client";
import { nextFromUrl } from "@/lib/auth-validation";
import { SkyHero } from "@/components/SkyHero";

export function Quiz({ initial, returning }: { initial: Record<string, string[]>; returning: boolean }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>(initial);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const done = step >= QUIZ.length;
  const q = QUIZ[Math.min(step, QUIZ.length - 1)];
  const picked = answers[q.id] ?? [];
  const profile = profileFromAnswers(answers);

  function toggle(id: string) {
    setAnswers((a) => {
      const cur = a[q.id] ?? [];
      const next = q.multi ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id];
      return { ...a, [q.id]: next };
    });
    if (!q.multi) setTimeout(() => setStep((s) => s + 1), 220);
  }

  async function save() {
    setSaving(true);
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    // upsert: works even if the profile row is missing
    await supabase
      .from("profiles")
      .upsert({ user_id: data.user!.id, ...profile, onboarded: true, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    router.push(nextFromUrl() ?? (returning ? "/home" : "/map"));
    router.refresh();
  }

  return (
    <div>
      <SkyHero className="pb-8 pt-8">
        <div className="mx-auto max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wider text-brand">✨ Your travel vibe · {done ? "all done!" : `question ${step + 1} of ${QUIZ.length}`}</p>
          <div className="mt-3 flex gap-1.5">
            {QUIZ.map((_, i) => (
              <div key={i} className={clsx("h-2 flex-1 rounded-full transition", i < step || done ? "bg-brand" : i === step ? "bg-sun" : "bg-white/70")} />
            ))}
          </div>
        </div>
      </SkyHero>
      <div className="mx-auto mt-8 max-w-2xl">

      <AnimatePresence mode="wait">
        {!done ? (
          <motion.div key={q.id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.2 }}>
            <h1 className="font-display text-4xl font-semibold text-brand sm:text-5xl">{q.title}</h1>
            {q.subtitle && <p className="mt-2 text-muted">{q.subtitle}</p>}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {q.options.map((o) => {
                const on = picked.includes(o.id);
                return (
                  <button
                    key={o.id}
                    onClick={() => toggle(o.id)}
                    className={clsx(
                      "card relative flex items-center gap-4 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md",
                      on && "border-brand bg-sun-tint ring-2 ring-brand",
                    )}
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-surface-2 text-3xl">{o.emoji}</span>
                    <span className="font-medium">{o.label}</span>
                    {on && <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-brand text-xs font-bold text-on-brand" aria-hidden>✓</span>}
                  </button>
                );
              })}
            </div>
            <div className="mt-8 flex justify-between">
              <button className="btn-ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>← Back</button>
              {q.multi && (
                <button className="btn-primary" disabled={!picked.length} onClick={() => setStep((s) => s + 1)}>Next →</button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div key="result" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card p-8 text-center">
            <div className="text-5xl">🎉</div>
            <h1 className="mt-3 font-display text-4xl font-semibold text-brand">You&apos;re a…</h1>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {profile.traveler_types.map((t) => (
                <span key={t} className="rounded-full bg-sun px-4 py-2 font-semibold text-on-sun shadow-sm">{TYPE_LABELS[t]}</span>
              ))}
            </div>
            <p className="mt-5 text-sm text-muted">
              Into {profile.interests.slice(0, 6).join(", ")}{profile.interests.length > 6 ? "…" : ""} · {profile.pace} pace · {profile.budget_style} budget
            </p>
            <div className="mt-8 flex justify-center gap-3">
              <button className="btn-ghost" onClick={() => setStep(0)}>Retake</button>
              <button className="btn-cta" onClick={save} disabled={saving}>{saving ? "Saving…" : "Looks like me →"}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}
