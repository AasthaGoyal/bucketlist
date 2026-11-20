"use client";
import { useRef } from "react";
import { OTP_LENGTH, cleanCode } from "@/lib/auth-validation";

/** Six boxes for a one-time code. Accepts typing, backspace and pasting the whole code. */
export function CodeInput({ value, onChange, length = OTP_LENGTH, disabled }: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  disabled?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  function setAt(i: number, d: string) {
    const next = (value.slice(0, i) + d + value.slice(i + 1)).slice(0, length);
    onChange(cleanCode(next));
  }

  return (
    <div className="flex justify-center gap-1.5 sm:gap-2" onPaste={(e) => {
      e.preventDefault();
      const pasted = cleanCode(e.clipboardData.getData("text")).slice(0, length);
      onChange(pasted);
      refs.current[Math.min(pasted.length, length - 1)]?.focus();
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          className="h-12 w-0 min-w-0 flex-1 rounded-[10px] border border-line bg-surface text-center font-display text-xl font-bold text-brand outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:opacity-50 sm:h-14 sm:max-w-12 sm:text-2xl"
          onChange={(e) => {
            const d2 = cleanCode(e.target.value).slice(-1);
            if (!d2) return;
            setAt(i, d2);
            refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              if (digits[i]) setAt(i, "");
              else if (i > 0) {
                onChange(value.slice(0, i - 1) + value.slice(i));
                refs.current[i - 1]?.focus();
              }
            }
            if (e.key === "ArrowLeft") refs.current[i - 1]?.focus();
            if (e.key === "ArrowRight") refs.current[i + 1]?.focus();
          }}
        />
      ))}
    </div>
  );
}
