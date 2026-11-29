"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { COUNTRIES, WorldMap, type CountryFeature } from "./WorldMap";
import { SkyHero } from "@/components/SkyHero";
import { Postcard } from "@/components/postcard/Postcard";
import { Stamp } from "@/components/postcard/Stamp";
import { PassportShare } from "./PassportShare";
import { TOTAL_COUNTRIES } from "@/lib/passport";
import { usePhoto } from "@/components/usePhoto";
import { countryByMapCode, flag } from "@/lib/guide/search";
import { INSPO } from "@/lib/inspiration";
import { bestLabel } from "@/lib/climate";
import { matchCountries } from "@/lib/map-gestures";

export type BucketItem = {
  id: string;
  country_code: string;
  country_name: string;
  place_name: string | null;
  lat: number | null;
  lng: number | null;
  status: "want" | "visited";
  notes: string | null;
};

type PlaceResult = { place_id: string; name: string; address: string; lat: number | null; lng: number | null };


export function BucketMap({ initial }: { initial: BucketItem[] }) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState(initial);
  const [selected, setSelected] = useState<CountryFeature | null>(null);
  const [error, setError] = useState("");
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);

  const countryRows = items.filter((i) => !i.place_name);
  const statusById = useMemo(() => new Map(countryRows.map((i) => [i.country_code, i.status])), [countryRows]);
  const pins = items
    .filter((i) => i.place_name && i.lat != null && i.lng != null)
    .map((i) => ({ id: i.id, lat: i.lat!, lng: i.lng!, status: i.status, label: i.place_name! }));

  const visited = countryRows.filter((i) => i.status === "visited");
  const wanted = countryRows.filter((i) => i.status === "want");
  const pct = Math.round((visited.length / TOTAL_COUNTRIES) * 100);

  async function setCountryStatus(c: CountryFeature, status: "want" | "visited" | null) {
    setError("");
    const existing = countryRows.find((i) => i.country_code === c.id);
    const { data: auth } = await supabase.auth.getUser();
    if (status === null) {
      if (!existing) return;
      setItems((xs) => xs.filter((x) => x.id !== existing.id));
      const { error } = await supabase.from("bucket_list_items").delete().eq("id", existing.id);
      if (error) setError(error.message);
      return;
    }
    if (existing) {
      setItems((xs) => xs.map((x) => (x.id === existing.id ? { ...x, status } : x)));
      const { error } = await supabase.from("bucket_list_items").update({ status }).eq("id", existing.id);
      if (error) setError(error.message);
    } else {
      const { data, error } = await supabase
        .from("bucket_list_items")
        .insert({ user_id: auth.user!.id, country_code: c.id, country_name: c.properties.name, status })
        .select()
        .single();
      if (error) setError(error.message);
      else setItems((xs) => [...xs, data as BucketItem]);
    }
  }

  async function addPlace(c: CountryFeature, p: PlaceResult) {
    const { data: auth } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("bucket_list_items")
      .insert({
        user_id: auth.user!.id,
        country_code: c.id,
        country_name: c.properties.name,
        place_name: p.name,
        lat: p.lat,
        lng: p.lng,
        status: "want",
      })
      .select()
      .single();
    if (error) return setError(error.message);
    setItems((xs) => [...xs, data as BucketItem]);
    if (!statusById.get(c.id)) setCountryStatus(c, "want");
  }

  async function togglePlace(item: BucketItem) {
    const status = item.status === "want" ? "visited" : "want";
    setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, status } : x)));
    await supabase.from("bucket_list_items").update({ status }).eq("id", item.id);
  }

  async function removePlace(item: BucketItem) {
    setItems((xs) => xs.filter((x) => x.id !== item.id));
    await supabase.from("bucket_list_items").delete().eq("id", item.id);
  }

  const select = (code: string) => setSelected(COUNTRIES.find((c) => c.id === code) ?? null);

  return (
    <div className="space-y-12">
      <SkyHero className="pb-10 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-5xl font-semibold text-brand">Your Dream map 🌍</h1>
            <p className="mt-2 max-w-md text-lg font-medium text-brand">Search or tap any country to add it to your bucket list or mark it visited.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Bubble value={visited.length} label="visited" dot="var(--leaf)" />
            <Bubble value={wanted.length} label={wanted.length === 1 ? "dream" : "dreams"} dot="var(--sun)" />
            <Bubble value={`${pct}%`} label="of the world" dot="var(--brand)" />
          </div>
        </div>
        <div className="mt-6 h-2.5 overflow-hidden rounded-full bg-white/70" aria-hidden>
          <motion.div className="h-full rounded-full bg-leaf" initial={{ width: 0 }} animate={{ width: `${Math.max(pct, visited.length ? 1 : 0)}%` }} />
        </div>
      </SkyHero>

      <CountrySearch
        onPick={(c) => {
          setSelected(c);
          setFocus({ id: c.id, n: Date.now() });
          // phones: the country panel sits under the map, so bring it into view
          setTimeout(() => {
            if (window.matchMedia("(max-width: 1023px)").matches) document.getElementById("country-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 250);
        }}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <WorldMap statusById={statusById} pins={pins} selectedId={selected?.id ?? null} onSelect={setSelected} focusId={focus} />

        <AnimatePresence mode="wait">
          {selected ? (
            <CountryPanel
              key={selected.id}
              country={selected}
              status={statusById.get(selected.id) ?? null}
              places={items.filter((i) => i.place_name && i.country_code === selected.id)}
              onStatus={(s) => setCountryStatus(selected, s)}
              onAddPlace={(p) => addPlace(selected, p)}
              onTogglePlace={togglePlace}
              onRemovePlace={removePlace}
              onClose={() => setSelected(null)}
            />
          ) : (
            <motion.aside key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card max-h-[560px] overflow-auto p-5">
              <h2 className="font-display text-xl font-semibold text-brand">✨ Bucket list</h2>
              {wanted.length === 0 ? (
                <p className="mt-2 text-sm text-muted">Nothing yet. Tap a country on the map to start dreaming.</p>
              ) : (
                <ul className="mt-3 space-y-1">
                  {wanted.map((w) => (
                    <li key={w.id}>
                      <button onClick={() => select(w.country_code)} className="flex w-full items-center gap-2 rounded-[10px] px-2 py-1.5 text-left hover:bg-surface-2">
                        <span className="text-lg" aria-hidden>{flagFor(w.country_code)}</span>
                        <span className="flex-1">{w.country_name}</span>
                        <span className="text-xs text-muted">{items.filter((i) => i.place_name && i.country_code === w.country_code).length || ""} 📍</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-5 rounded-[14px] bg-surface-2 p-3 text-xs text-muted">💡 Tip: drag to move the map. Pinch, double-tap, scroll or use + / − to zoom.</p>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
      {error && <p className="text-sm text-pin-ink">{error}</p>}

      {/* dreams as postcards */}
      <section>
        <h2 className="font-display text-3xl font-semibold text-brand">✨ Your dreams</h2>
        <p className="mb-4 text-muted">Every country on your bucket list, with the best time to go.</p>
        {wanted.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {wanted.map((w) => (
              <DreamCard
                key={w.id}
                item={w}
                places={items.filter((i) => i.place_name && i.country_code === w.country_code).map((i) => i.place_name!)}
                onOpen={() => {
                  select(w.country_code);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            ))}
          </div>
        ) : (
          <div className="card p-6 text-muted">Your dream postcards appear here. Tap a country on the map and choose ✨ Want to go.</div>
        )}
      </section>

      {/* visited as stamps */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-3xl font-semibold text-brand">🛂 Been there</h2>
          <PassportShare visitedCount={visited.length} />
        </div>
        <p className="mb-4 text-muted">{visited.length ? `${visited.length} stamp${visited.length === 1 ? "" : "s"} in your passport.` : "Mark the countries you've visited and collect a stamp for each."}</p>
        {visited.length > 0 && (
          <div className="card flex flex-wrap gap-5 p-6">
            {visited.map((v, k) => (
              <button key={v.id} onClick={() => { select(v.country_code); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label={`Open ${v.country_name}`}>
                <Stamp flag={flagFor(v.country_code)} name={v.country_name} index={k} sub="Visited" />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function flagFor(code: string) {
  const g = countryByMapCode(code);
  return g ? flag(g.iso2) : "🌍";
}

function Bubble({ value, label, dot }: { value: number | string; label: string; dot: string }) {
  return (
    <div className="flex min-w-[96px] flex-col items-center rounded-[20px] bg-white/90 px-4 py-2 shadow-sm">
      <div className="font-display text-3xl font-semibold text-brand">{value}</div>
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <i className="inline-block h-2 w-2 rounded-full" style={{ background: dot }} />
        {label}
      </div>
    </div>
  );
}

function DreamCard({ item, places, onOpen }: { item: BucketItem; places: string[]; onOpen: () => void }) {
  const guide = countryByMapCode(item.country_code);
  const inspo = guide ? INSPO[guide.id] : null;
  const img = usePhoto({ code: item.country_code, name: item.country_name, width: 960 });
  return (
    <Postcard img={img} alt={item.country_name} caption={item.country_name} stamp={flagFor(item.country_code)}>
      {inspo && <p className="text-sm text-muted">{inspo.hook}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
        {inspo && <span className="rounded-full bg-sun-tint px-2.5 py-1 font-semibold text-ink">✨ Best: {bestLabel(inspo.best)}</span>}
        {guide && <span className="rounded-full bg-surface-2 px-2.5 py-1 font-medium">🗓️ {guide.days.ideal} days</span>}
        {places.length > 0 && <span className="rounded-full bg-surface-2 px-2.5 py-1 font-medium">📍 {places.length} place{places.length === 1 ? "" : "s"}</span>}
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <button onClick={onOpen} className="text-sm font-semibold text-muted hover:text-brand">Edit</button>
        <Link href={guide ? `/explore?add=${guide.id}` : `/explore?destination=${encodeURIComponent(item.country_name)}`} className="text-sm font-semibold text-brand underline underline-offset-4">
          Plan this →
        </Link>
      </div>
    </Postcard>
  );
}

function CountryPanel({
  country,
  status,
  places,
  onStatus,
  onAddPlace,
  onTogglePlace,
  onRemovePlace,
  onClose,
}: {
  country: CountryFeature;
  status: "want" | "visited" | null;
  places: BucketItem[];
  onStatus: (s: "want" | "visited" | null) => void;
  onAddPlace: (p: PlaceResult) => void;
  onTogglePlace: (i: BucketItem) => void;
  onRemovePlace: (i: BucketItem) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchNote, setSearchNote] = useState("");
  const img = usePhoto({ code: country.id, name: country.properties.name, width: 960 });
  const guide = countryByMapCode(country.id);
  const inspo = guide ? INSPO[guide.id] : null;

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setSearching(true);
    const res = await fetch(`/api/places/search?q=${encodeURIComponent(`${q} ${country.properties.name}`)}`);
    const json = await res.json().catch(() => ({}));
    setResults(json.results ?? []);
    setSearchNote(res.ok ? "" : json.error ?? "Search didn't work. Please try again.");
    setSearching(false);
  }

  return (
    <motion.aside id="country-panel" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="card scroll-mt-24 overflow-hidden">
      <div className="relative h-40 bg-surface-2">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={country.properties.name} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-6xl" aria-hidden>{flagFor(country.id)}</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#06213f]/80 to-transparent" aria-hidden />
        <h2 className="absolute bottom-3 left-4 right-12 font-display text-3xl font-semibold text-white drop-shadow">
          {flagFor(country.id)} {country.properties.name}
        </h2>
        <button onClick={onClose} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-brand hover:bg-white" aria-label="Close">✕</button>
      </div>
      <div className="p-5 pt-1">
      {inspo && <p className="mt-3 text-sm text-muted">{inspo.hook} · ✨ Best {bestLabel(inspo.best)}</p>}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          onClick={() => onStatus(status === "want" ? null : "want")}
          className={clsx("btn border", status === "want" ? "border-transparent text-on-sun" : "border-line bg-surface")}
          style={status === "want" ? { background: "var(--sun)" } : undefined}
        >
          ✨ Want to go
        </button>
        <button
          onClick={() => onStatus(status === "visited" ? null : "visited")}
          className={clsx("btn border", status === "visited" ? "border-transparent text-on-sea" : "border-line bg-surface")}
          style={status === "visited" ? { background: "var(--sea)" } : undefined}
        >
          ✅ Been there
        </button>
      </div>

      <Link
        href={guide ? `/explore?add=${guide.id}` : `/explore?destination=${encodeURIComponent(country.properties.name)}`}
        className="btn-cta mt-3 w-full"
      >
        🧭 Explore & plan a trip
      </Link>

      <div className="mt-6">
        <h3 className="text-sm font-semibold text-brand">📍 Places in {country.properties.name}</h3>
        <form onSubmit={search} className="mt-2 flex gap-2">
          <input className="input py-2 text-sm" placeholder="e.g. Kyoto, Ha Long Bay…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-ghost px-3" disabled={searching}>{searching ? "…" : "🔎"}</button>
        </form>
        {searchNote && <p className="mt-2 text-sm text-pin-ink">{searchNote}</p>}
        {results.length > 0 && (
          <ul className="mt-2 space-y-1 rounded-xl border border-line p-1">
            {results.map((r) => (
              <li key={r.place_id}>
                <button
                  className="w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2"
                  onClick={() => {
                    onAddPlace(r);
                    setResults([]);
                    setQ("");
                  }}
                >
                  <div className="font-medium">{r.name}</div>
                  <div className="truncate text-xs text-muted">{r.address}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
        <ul className="mt-3 space-y-1.5">
          {places.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm">
              <button onClick={() => onTogglePlace(p)} title="Toggle visited">{p.status === "visited" ? "✅" : "⭕"}</button>
              <span className={clsx("flex-1", p.status === "visited" && "text-muted line-through")}>{p.place_name}</span>
              <button onClick={() => onRemovePlace(p)} className="text-muted hover:text-pin-ink" aria-label="Remove">✕</button>
            </li>
          ))}
        </ul>
      </div>
      </div>
    </motion.aside>
  );
}

/** 🔎 Type a country, pick from suggestions: opens it without tapping the map (handy on phones). */
function CountrySearch({ onPick }: { onPick: (c: CountryFeature) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = useMemo(() => COUNTRIES.map((c) => ({ c, name: c.properties.name })), []);
  const hits = matchCountries(q, list, 8);

  function pick(i: number) {
    const h = hits[i];
    if (!h) return;
    onPick(h.c);
    setQ("");
    setOpen(false);
  }

  return (
    <div className="relative mx-auto max-w-xl">
      <label htmlFor="country-search" className="sr-only">Search a country</label>
      <input
        id="country-search"
        className="input rounded-full py-3 pl-11"
        placeholder="Search a country, e.g. Japan"
        autoComplete="off"
        value={q}
        role="combobox"
        aria-expanded={open && hits.length > 0}
        aria-controls="country-search-list"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter") { e.preventDefault(); pick(active); }
          if (e.key === "Escape") setOpen(false);
        }}
      />
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" aria-hidden>🔎</span>
      {open && hits.length > 0 && (
        <ul id="country-search-list" role="listbox" className="absolute inset-x-0 top-[3.4rem] z-30 overflow-hidden rounded-[20px] border border-line bg-white shadow-lg">
          {hits.map((h, i) => {
            const g = countryByMapCode(h.c.id);
            return (
              <li key={h.c.id} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  // pointerdown fires before the input loses focus on phones, so the tap always lands
                  onPointerDown={(e) => {
                    e.preventDefault();
                    pick(i);
                  }}
                  className={clsx("flex w-full items-center gap-3 px-4 py-2.5 text-left", i === active ? "bg-surface-2" : "hover:bg-surface-2")}
                >
                  <span className="text-xl" aria-hidden>{g ? flag(g.iso2) : "🌍"}</span>
                  <span className="font-medium">{h.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
