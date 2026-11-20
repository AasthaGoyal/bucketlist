"use client";
import { useId, useMemo, useState } from "react";
import clsx from "clsx";
import { allCountries } from "@/lib/countries";
import { matchCountries } from "@/lib/map-gestures";
import { flag } from "@/lib/guide/search";

/**
 * Country text box with our own suggestion list (works the same on phones and desktop,
 * unlike the browser's <datalist>, which iPhones barely show).
 */
export function CountryInput({ id, value, onChange, placeholder = "e.g. New Zealand", className }: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const listId = useId();
  const countries = useMemo(() => allCountries(), []);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hits = matchCountries(value, countries, 6);
  const exact = hits.length === 1 && hits[0].name.toLowerCase() === value.trim().toLowerCase();
  const show = open && hits.length > 0 && !exact;

  function pick(i: number) {
    const h = hits[i];
    if (!h) return;
    onChange(h.name);
    setOpen(false);
  }

  return (
    <div className={clsx("relative", className)}>
      <input
        id={id}
        className="input"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={listId}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter") { e.preventDefault(); pick(active); }
          if (e.key === "Escape") setOpen(false);
        }}
      />
      {show && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-[14px] border border-line bg-white py-1 shadow-lg">
          {hits.map((h, i) => (
            <li key={h.iso2} role="option" aria-selected={i === active}>
              <button
                type="button"
                // pointerdown fires before the input loses focus on phones, so the tap always lands
                onPointerDown={(e) => {
                  e.preventDefault();
                  pick(i);
                }}
                className={clsx("flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[15px]", i === active ? "bg-surface-2" : "hover:bg-surface-2")}
              >
                <span aria-hidden>{flag(h.iso2)}</span>
                <span>{h.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
