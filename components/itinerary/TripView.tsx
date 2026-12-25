"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import type { BookingRow, IdeaPlace, ItineraryItemRow, ParsedBooking, TripRow, TripStopRow } from "@/lib/schemas";
import { km } from "@/lib/route";
import { journeyCard } from "@/lib/journey-card";
import { TIME_SLOTS } from "@/lib/schemas";
import { costTotal, hasBudget, totalLabel } from "@/lib/prices";
import { LOCALE, checkedCount, fmtDuration, defaultTripTitle, fmtMoney, formatDay, groupByDay, moveItem, runPool, stopForDay, toWallClockUtc } from "@/lib/itinerary";
import { Board, type DayActions } from "./Board";
import { AtAGlance } from "./AtAGlance";
import { BookingModal } from "./BookingModal";
import { SaveTripDialog } from "./SaveTripDialog";
import type { Experience } from "@/lib/viator";
import { tourRow } from "@/lib/tour-picks";
import { TripCover } from "./TripCover";
import { ShareButton } from "./ShareButton";
import { BookYourTrip } from "./BookYourTrip";
import { track } from "@/lib/analytics";
import type { CardActions } from "./ItineraryCard";

const LOADING_LINES = [
  "🔎 Skipping the tourist-trap top 10…",
  "⭐ Checking this month's reviews…",
  "🚫 Filtering out closed and fading spots…",
  "🍜 Finding food that matches your vibe…",
  "🧭 Grouping stops by neighbourhood…",
  "💰 Balancing your budget…",
  "✨ Sprinkling in hidden gems…",
];

/**
 * The build's steps, shown with a seconds counter so a slow build doesn't look frozen. The server answers once, so
 * the step shown is the usual one at that point in time (places first, then the plan), not a live report.
 */
export const BUILD_STEPS = [
  { at: 0, label: "Finding places" },
  { at: 6, label: "Checking reviews and opening hours" },
  { at: 12, label: "Building your days" },
  { at: 25, label: "Final touches" },
];
export const buildStep = (seconds: number) => BUILD_STEPS.reduce((cur, s, i) => (seconds >= s.at ? i : cur), 0);

function BuildSteps({ seconds }: { seconds: number }) {
  const current = buildStep(seconds);
  return (
    <ol className="space-y-1 text-left text-sm" aria-live="polite" data-build-steps>
      {BUILD_STEPS.map((s, i) => (
        <li key={s.label} className={i < current ? "text-muted" : i === current ? "font-semibold text-ink" : "text-muted/60"}>
          {i < current ? "✓" : i === current ? "⏳" : "○"} {s.label}
          {i === current ? "…" : ""}
        </li>
      ))}
    </ol>
  );
}

export function TripView({ trip: initialTrip, initialItems, initialBookings, stops: initialStops = [], autoGenerate, pace = "balanced", partners = [], homeCountry = null }: {
  pace?: "slow" | "balanced" | "packed";
  trip: TripRow;
  initialItems: ItineraryItemRow[];
  initialBookings: BookingRow[];
  stops?: TripStopRow[];
  /** affiliate partners switched on (ids only; from the server) */
  partners?: string[];
  /** the traveller's home country (profile), for the flight search link */
  homeCountry?: string | null;
  autoGenerate: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [trip, setTrip] = useState(initialTrip);
  const [items, setItemsState] = useState(initialItems);
  const [bookings, setBookings] = useState(initialBookings);
  const [tab, setTab] = useState<"board" | "glance">("board");
  const [generating, setGenerating] = useState(false);
  const [line, setLine] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [stops, setStops] = useState<TripStopRow[]>(initialStops);
  // per-stop build status while generating: name → "waiting" | "building" | "done" | "error"
  const [progress, setProgress] = useState<{ name: string; state: "waiting" | "building" | "done" | "error" }[] | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [bookingOpen, setBookingOpen] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [toast, setToast] = useState("");
  // Undo for the last move/delete: a label + how to put things back
  const [undo, setUndo] = useState<{ label: string; run: () => Promise<void> } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function offerUndo(label: string, run: () => Promise<void>) {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ label, run });
    undoTimer.current = setTimeout(() => setUndo(null), 6000);
  }
  const started = useRef(false);

  const setItems = useCallback((fn: (prev: ItineraryItemRow[]) => ItineraryItemRow[]) => setItemsState(fn), []);
  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), Math.max(3500, msg.length * 55)); // longer messages stay up long enough to read
  };

  async function reload() {
    const [{ data: t }, { data: its }, { data: st }] = await Promise.all([
      supabase.from("trips").select("*").eq("id", trip.id).single(),
      supabase.from("itinerary_items").select("*").eq("trip_id", trip.id).order("day_index").order("sort_order"),
      supabase.from("trip_stops").select("*").eq("trip_id", trip.id).order("position"),
    ]);
    if (t) setTrip(t as TripRow);
    setItemsState((its ?? []) as ItineraryItemRow[]);
    if (st) setStops(st as TripStopRow[]);
  }

  async function generate() {
    setGenerating(true);
    setConfirmRegen(false);
    const ordered = [...stops].sort((a, b) => a.position - b.position);
    const jobs: { stop_id?: string; name: string }[] = ordered.length
      ? ordered.map((s) => ({ stop_id: s.id, name: `${s.flag ?? ""} ${s.place_name}`.trim() }))
      : [{ name: trip.destination }];
    const states = jobs.map((j) => ({ name: j.name, state: "waiting" as const }));
    setProgress(states);
    const mark = (i: number, state: "building" | "done" | "error") =>
      setProgress((p) => (p ? p.map((x, k) => (k === i ? { ...x, state } : x)) : p));

    // Build up to 3 stops at the same time; each stop shows up on the board as soon as it's ready.
    const results = await runPool(jobs, 3, async (job, i) => {
      mark(i, "building");
      const res = await fetch("/api/itinerary/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trip_id: trip.id, ...(job.stop_id ? { stop_id: job.stop_id } : {}) }),
      });
      const json = await res.json().catch(() => ({}));
      mark(i, res.ok ? "done" : "error");
      if (res.ok) await reload();
      return { ok: res.ok, status: res.status, json, name: job.name };
    });

    const failed = results.filter((r) => !r.ok);
    const usedFallback = results.some((r) => r.ok && r.json.fallback);
    const summaries = results.filter((r) => r.ok && r.json.summary).map((r) => `${r.name}: ${r.json.summary}`);
    if (ordered.length && summaries.length) {
      await supabase.from("trips").update({ summary: summaries.join("\n"), status: failed.length ? "error" : "ready" }).eq("id", trip.id);
    }
    await reload();
    setProgress(null);
    setGenerating(false);
    if (results.length > failed.length) {
      track("itinerary_generated", { days: trip.days, stops: Math.max(1, ordered.length), smart_rules: usedFallback });
    }
    // daily limit (429): every stop gets the same friendly message, so show it once without the list of stops
    const limited = failed.find((f) => f.status === 429 && f.json.error);
    if (limited) flash(`😕 ${limited.json.error}`);
    else if (failed.length) flash(`😕 Couldn't build ${failed.map((f) => f.name).join(", ")}: ${failed[0].json.error ?? "please try again"}`);
    else if (usedFallback) flash("🧭 Built with smart rules (AI busy or limit reached). Regenerate later for AI picks.");
    router.replace(`/trips/${trip.id}`);
  }


  useEffect(() => {
    if (autoGenerate && !started.current) {
      started.current = true;
      generate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGenerate]);

  useEffect(() => {
    if (!generating) return;
    const started = Date.now();
    setSeconds(0);
    const t = setInterval(() => setLine((l) => (l + 1) % LOADING_LINES.length), 2600);
    const tick = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => {
      clearInterval(t);
      clearInterval(tick);
    };
  }, [generating]);

  // ── card actions ──
  const markBusy = (id: string, on: boolean) =>
    setBusyIds((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const [saveOpen, setSaveOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const displayTitle = trip.title || defaultTripTitle(trip, stops);
  const checked = checkedCount(items);
  const emptyDays = groupByDay(items, trip.days).filter((d) => d.length === 0).length;

  /** Sets the trip's budget (trips saved without one store 0). Prices already in the plan aren't changed. */
  async function saveBudget(value: number) {
    if (!(value > 0)) return;
    const budget = Math.round(value);
    const { error } = await supabase.from("trips").update({ budget }).eq("id", trip.id);
    if (error) return flash(`😕 ${error.message}`);
    setTrip((t) => ({ ...t, budget }));
    flash("💰 Budget set");
  }

  async function saveTrip(title: string, startDate: string | null) {
    const update = { title, start_date: startDate, saved_at: new Date().toISOString() };
    const { error } = await supabase.from("trips").update(update).eq("id", trip.id);
    if (error) {
      return flash(/title|saved_at/.test(error.message) ? "😕 The database needs update 004 first (see setup)." : `😕 ${error.message}`);
    }
    setTrip((t) => ({ ...t, ...update }));
    setSaveOpen(false);
    flash("💾 Saved! Find it any time under Trips.");
  }

  async function renameTrip(title: string) {
    setRenaming(false);
    const clean = title.trim();
    if (!clean || clean === displayTitle) return;
    setTrip((t) => ({ ...t, title: clean }));
    const { error } = await supabase.from("trips").update({ title: clean }).eq("id", trip.id);
    if (error) flash(`😕 Couldn't rename: ${error.message}`);
  }

  async function deleteTrip() {
    const { error } = await supabase.from("trips").delete().eq("id", trip.id);
    if (error) return flash(`😕 ${error.message}`);
    router.push("/trips");
    router.refresh();
  }

  const [busyDay, setBusyDay] = useState<number | null>(null);

  /** Put a bookable tour (Viator) into a day (at `index`, or the end). */
  async function addTour(exp: Experience, stop: TripStopRow, day: number, index: number) {
    const dayItems = groupByDay(items, trip.days)[day] ?? [];
    const at = Math.min(index, dayItems.length);
    const prev = dayItems[at - 1]?.sort_order;
    const next = dayItems[at]?.sort_order;
    const sort_order = prev == null ? (next ?? 20) - 10 : next == null ? prev + 10 : Math.floor((prev + next) / 2);
    const owner = stopForDay(stops, day)?.stop ?? stop;
    const long = (exp.durationMin ?? 0) >= 300;
    const { data, error } = await supabase
      .from("itinerary_items")
      .insert(tourRow(exp, { trip_id: trip.id, stop_id: owner.id, day_index: day, sort_order, time_slot: long ? "morning" : "afternoon", tripCurrency: trip.currency }))
      .select()
      .single();
    if (error) return flash(/booking_url|provider/.test(error.message) ? "😕 Tours need a quick database update (migration 007)." : `😕 ${error.message}`);
    setItemsState((xs) => [...xs, data as ItineraryItemRow]);
    flash(`🎟️ Added to Day ${day + 1}. Book it on Viator when you're ready.`);
  }

  /** Put an idea from the tray into a day (at `index`, or the end). */
  async function addIdea(idea: IdeaPlace, stop: TripStopRow, day: number, index: number) {
    const dayItems = groupByDay(items, trip.days)[day] ?? [];
    // A day trip leads the day (out in the morning), with lunch near it, so the day doesn't come back to the city mid-day.
    const dayTrip = idea.day_trip_min != null;
    const at = dayTrip ? 0 : Math.min(index, dayItems.length);
    const prev = dayItems[at - 1]?.sort_order;
    const next = dayItems[at]?.sort_order;
    const sort_order = prev == null ? (next ?? 30) - 20 : next == null ? prev + 10 : Math.floor((prev + next) / 2);
    const slot = dayTrip ? "morning" : idea.role === "breakfast" ? "morning" : idea.role === "night" ? "evening" : idea.role === "food" ? (day % 2 ? "evening" : "afternoon") : "afternoon";
    const owner = stopForDay(stops, day)?.stop ?? stop;
    const lunch = dayTrip && idea.food_near && !items.some((i) => i.place_id === idea.food_near!.place_id) ? idea.food_near : null;
    const { data, error } = await supabase
      .from("itinerary_items")
      .insert({
        trip_id: trip.id,
        stop_id: owner.id,
        day_index: day,
        sort_order,
        time_slot: slot,
        title: idea.name,
        emoji: idea.emoji,
        category: idea.category,
        place_id: idea.place_id,
        address: idea.address,
        rating: idea.rating,
        review_count: idea.review_count,
        lat: idea.lat,
        lng: idea.lng,
        duration_min: dayTrip ? 180 : idea.role === "sight" ? 90 : 75,
        why_for_you: dayTrip
          ? `Day trip · about ${fmtDuration(idea.day_trip_min!)} each way · ⭐ ${idea.rating.toFixed(1)} from ${idea.review_count.toLocaleString(LOCALE)} reviews`
          : `Added from your ideas · ⭐ ${idea.rating.toFixed(1)} from ${idea.review_count.toLocaleString(LOCALE)} reviews`,
      })
      .select()
      .single();
    if (error) return flash(`😕 ${error.message}`);
    const added = [data as ItineraryItemRow];
    if (lunch) {
      const { data: food } = await supabase
        .from("itinerary_items")
        .insert({
          trip_id: trip.id, stop_id: owner.id, day_index: day, sort_order: sort_order + 5, time_slot: "afternoon",
          title: lunch.name, emoji: lunch.emoji, category: lunch.category, place_id: lunch.place_id, address: lunch.address,
          rating: lunch.rating, review_count: lunch.review_count, lat: lunch.lat, lng: lunch.lng, duration_min: 75,
          why_for_you: `Lunch near ${idea.name}, so you don't need to head back first · ⭐ ${lunch.rating.toFixed(1)}`,
        })
        .select()
        .single();
      if (food) added.push(food as ItineraryItemRow);
    }
    setItemsState((xs) => [...xs, ...added]);
    // take it (and its lunch) out of the tray
    const gone = new Set(added.map((a) => a.place_id));
    const remaining = (stop.ideas ?? []).filter((i) => !gone.has(i.place_id));
    setStops((ss) => ss.map((x) => (x.id === stop.id ? { ...x, ideas: remaining } : x)));
    await supabase.from("trip_stops").update({ ideas: remaining }).eq("id", stop.id);
    flash(
      dayTrip
        ? `🚆 Day trip to ${idea.name} added to Day ${day + 1}${added.length > 1 ? `, with lunch at ${lunch!.name}` : ""}.${
            dayItems.length ? ` Day ${day + 1} also has ${dayItems.length} stop${dayItems.length > 1 ? "s" : ""} in town: move ${dayItems.length > 1 ? "them" : "it"} to another day to avoid heading back mid-day.` : ""
          }`
        : `💡 Added ${idea.name} to Day ${day + 1}`,
    );
  }

  const dayActions: DayActions = {
    busyDay,
    onRegenerate: stops.length
      ? async (day) => {
          const stop = stopForDay(stops, day)?.stop;
          if (!stop) return;
          setBusyDay(day);
          const res = await fetch("/api/itinerary/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ trip_id: trip.id, stop_id: stop.id, day_index: day }),
          });
          const json = await res.json().catch(() => ({}));
          await reload();
          setBusyDay(null);
          if (!res.ok) flash(`😕 ${json.error ?? "Couldn't rebuild that day"}`);
          else flash(json.fallback ? `🎲 Day ${day + 1} rebuilt (smart rules)` : `🎲 Day ${day + 1} rebuilt`);
        }
      : undefined,
    onLighten: (day) => {
      const candidates = (groupByDay(items, trip.days)[day] ?? []).filter((i) => !i.locked);
      if (!candidates.length) return flash("Every card on this day is locked 🔒");
      const rated = candidates.filter((i) => i.rating != null);
      const drop = rated.length ? rated.reduce((a, b) => (Number(a.rating) <= Number(b.rating) ? a : b)) : candidates[candidates.length - 1];
      actions.onDelete(drop);
    },
    onAddFood: stops.length
      ? (day) => {
          const stop = stopForDay(stops, day)?.stop;
          const food = (stop?.ideas ?? []).filter((i) => i.role === "food" || i.role === "breakfast");
          if (!stop || !food.length) return flash("No more food ideas for this stop. Try 🎲 Regenerate this day.");
          const pts = (groupByDay(items, trip.days)[day] ?? []).filter((i) => i.lat != null && i.lng != null);
          const centre = pts.length
            ? { lat: pts.reduce((s2, p) => s2 + Number(p.lat), 0) / pts.length, lng: pts.reduce((s2, p) => s2 + Number(p.lng), 0) / pts.length }
            : null;
          const pick = centre
            ? food.filter((f) => f.lat != null).sort((a, b) => km(centre, a as { lat: number; lng: number }) - km(centre, b as { lat: number; lng: number }))[0] ?? food[0]
            : food[0];
          addIdea(pick, stop, day, Number.MAX_SAFE_INTEGER);
        }
      : undefined,
  };

  const dayOptions = Array.from({ length: trip.days }, (_, d) => {
    const st = stopForDay(stops, d)?.stop;
    const date = formatDay(trip.start_date, d);
    return { day: d, label: `Day ${d + 1}${st ? ` · ${st.flag ?? ""} ${st.place_name}` : ""}${date ? ` · ${date}` : ""}` };
  });

  const actions: CardActions = {
    onSwap: async (item) => {
      markBusy(item.id, true);
      const res = await fetch("/api/itinerary/swap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_id: item.id }),
      });
      const json = await res.json().catch(() => ({}));
      markBusy(item.id, false);
      if (!res.ok) return flash(`😕 ${json.error ?? "No alternative found"}`);
      setItemsState((xs) => xs.map((x) => (x.id === item.id ? (json.item as ItineraryItemRow) : x)));
      flash(`🔄 Swapped in ${json.item.title}`);
    },
    onLock: async (item) => {
      setItemsState((xs) => xs.map((x) => (x.id === item.id ? { ...x, locked: !x.locked } : x)));
      await supabase.from("itinerary_items").update({ locked: !item.locked }).eq("id", item.id);
    },
    onDelete: async (item) => {
      setItemsState((xs) => xs.filter((x) => x.id !== item.id));
      await supabase.from("itinerary_items").delete().eq("id", item.id);
      offerUndo(`Removed ${item.title}`, async () => {
        // put the exact same card back (same id, same position)
        setItemsState((xs) => [...xs, item]);
        await supabase.from("itinerary_items").insert(item);
      });
    },
    onMoveTo: (item, day) => {
      const before = items;
      const target = groupByDay(items, trip.days)[day] ?? [];
      const { items: next, changed } = moveItem(items, trip.days, item.id, day, target.length);
      setItemsState(next);
      persistOrder(changed, before);
    },
    dayOptions,
    onChangeJourney: async (item, optionId) => {
      const stop = stops.find((st) => st.id === item.stop_id);
      const arrival = stop?.arrival;
      const next = arrival?.options.find((o) => o.id === optionId);
      if (!stop || !arrival || !next) return;
      const mid = (o: { costUsd: [number, number] }) => (o.costUsd[0] + o.costUsd[1]) / 2;
      const rate = mid(arrival.option) > 0 ? arrival.option.cost / mid(arrival.option) : 1;
      const updatedArrival = { ...arrival, option: { ...next, cost: Math.round(mid(next) * rate) } };
      const card = journeyCard(trip.id, stop.id, item.day_index, arrival.from, stop.place_name, updatedArrival.option);
      const patch = { title: card.title, emoji: card.emoji, est_cost: card.est_cost, duration_min: card.duration_min, why_for_you: card.why_for_you };
      setStops((ss) => ss.map((x) => (x.id === stop.id ? { ...x, arrival: updatedArrival } : x)));
      setItemsState((xs) => xs.map((x) => (x.id === item.id ? { ...x, ...patch } : x)));
      await Promise.all([
        supabase.from("trip_stops").update({ arrival: updatedArrival }).eq("id", stop.id),
        supabase.from("itinerary_items").update(patch).eq("id", item.id),
      ]);
      flash(`${next.emoji} Switched to ${next.kind === "scenic" ? next.title : next.title.toLowerCase()}`);
    },
    onRebuildDay: (day) => dayActions.onRegenerate?.(day),
    onCycleSlot: async (item) => {
      const next = TIME_SLOTS[(TIME_SLOTS.indexOf(item.time_slot) + 1) % TIME_SLOTS.length];
      setItemsState((xs) => xs.map((x) => (x.id === item.id ? { ...x, time_slot: next } : x)));
      await supabase.from("itinerary_items").update({ time_slot: next }).eq("id", item.id);
    },
  };

  async function saveRows(rows: ItineraryItemRow[]) {
    const results = await Promise.all(
      rows.map((c) => {
        const stopId = stopForDay(stops, c.day_index)?.stop.id;
        return supabase
          .from("itinerary_items")
          .update({ day_index: c.day_index, sort_order: c.sort_order, ...(stopId ? { stop_id: stopId } : {}) })
          .eq("id", c.id);
      }),
    );
    if (results.some((r) => r.error)) flash("😕 Couldn't save the new order. Refresh and try again.");
  }

  /** Save a move, then offer Undo (restores the board as it was before the move). */
  async function persistOrder(changed: ItineraryItemRow[], before: ItineraryItemRow[]) {
    await saveRows(changed);
    const moved = changed.find((c) => before.find((b) => b.id === c.id)?.day_index !== c.day_index);
    const label = moved ? `Moved ${moved.title} to Day ${moved.day_index + 1}` : "Reordered";
    offerUndo(label, async () => {
      const ids = new Set(changed.map((c) => c.id));
      const restore = before.filter((b) => ids.has(b.id));
      setItemsState((xs) => xs.map((x) => restore.find((r) => r.id === x.id) ?? x));
      await saveRows(restore);
    });
  }

  async function addCustom(dayIndex: number, title: string) {
    const day = groupByDay(items, trip.days)[dayIndex];
    const { data, error } = await supabase
      .from("itinerary_items")
      .insert({
        trip_id: trip.id,
        day_index: dayIndex,
        sort_order: ((day.length ? day[day.length - 1].sort_order : 0) || 0) + 10,
        time_slot: "afternoon",
        title,
        emoji: "📌",
        category: "custom",
        stop_id: stopForDay(stops, dayIndex)?.stop.id ?? null,
      })
      .select()
      .single();
    if (error) return flash(error.message);
    setItemsState((xs) => [...xs, data as ItineraryItemRow]);
  }

  async function saveBookings(parsed: ParsedBooking[], rawPath: string | null) {
    const rows = parsed.map((b) => ({
      trip_id: trip.id,
      type: b.type,
      provider: b.provider || null,
      confirmation_no: b.confirmation_no || null,
      start_at: toWallClockUtc(b.start_at),
      end_at: toWallClockUtc(b.end_at),
      origin: b.origin || null,
      destination: b.destination || null,
      address: b.address || null,
      raw_source_path: rawPath,
      parsed_json: b,
    }));
    const { data, error } = await supabase.from("bookings").insert(rows).select();
    if (error) return flash(error.message);
    setBookings((bs) => [...bs, ...((data ?? []) as BookingRow[])].sort((a, b) => (a.start_at ?? "").localeCompare(b.start_at ?? "")));
    flash(`✅ Added ${rows.length} booking${rows.length > 1 ? "s" : ""}`);
  }

  async function deleteBooking(id: string) {
    setBookings((bs) => bs.filter((b) => b.id !== id));
    await supabase.from("bookings").delete().eq("id", id);
  }

  const costs = costTotal(items, trip.budget);
  const total = costs.sum;
  const budget = Number(trip.budget);
  const withBudget = hasBudget(budget);
  const pct = withBudget ? Math.min(100, (total / budget) * 100) : 0;
  const over = withBudget && total > budget;
  const notCounted = costs.missing ? `, not counting ${costs.missing} ${costs.missing === 1 ? "place" : "places"} without prices` : "";

  return (
    <div className="space-y-6">
      {/* cover */}
      <TripCover trip={trip} stops={stops}>
        {renaming ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await renameTrip(titleDraft);
            }}
          >
            <input
              autoFocus
              className="input max-w-xl bg-white/95 py-1.5 font-display text-3xl font-semibold"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => renameTrip(titleDraft)}
              aria-label="Trip name"
            />
          </form>
        ) : (
          <h1
            className="cursor-text font-display text-4xl font-semibold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)] hover:underline hover:decoration-dotted sm:text-5xl"
            title="Click to rename"
            onClick={() => {
              setTitleDraft(displayTitle);
              setRenaming(true);
            }}
          >
            {displayTitle}
          </h1>
        )}
      </TripCover>

      <div className="flex flex-wrap items-center gap-2">
        {trip.saved_at ? (
          <span className="btn border border-sea/30 bg-leaf-tint text-sea">✓ Saved · changes save automatically</span>
        ) : (
          <button className="btn-cta" disabled={generating || !items.length} onClick={() => setSaveOpen(true)}>
            💾 Save trip{emptyDays > 0 ? <span className="rounded-full bg-white/50 px-1.5 text-[11px]">{emptyDays} empty</span> : null}
          </button>
        )}
        <button className="btn-ghost" onClick={() => setBookingOpen(true)}>✈️ Add booking</button>
        <ShareButton tripId={trip.id} initialToken={trip.share_token ?? null} />
        {items.length > 0 && <a className="btn-ghost" href={`/trips/${trip.id}/print`} target="_blank" rel="noreferrer">📄 PDF</a>}
        {confirmRegen ? (
          <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-1 text-sm">
            <span className="px-2 text-muted">Replace unlocked items?</span>
            <button className="btn-primary px-3 py-1.5" onClick={generate}>Yes</button>
            <button className="btn px-3 py-1.5" onClick={() => setConfirmRegen(false)}>No</button>
          </div>
        ) : (
          <button className={items.length ? "btn-ghost" : "btn-primary"} disabled={generating} onClick={() => (items.length ? setConfirmRegen(true) : generate())}>
            {items.length ? "🎲 Regenerate" : "✨ Generate"}
          </button>
        )}
        {!trip.saved_at && <span className="text-sm font-medium text-pin-ink">Draft, not saved yet</span>}
        <span className="flex-1" />
        {confirmDelete ? (
          <div className="flex items-center gap-1 rounded-full border border-pin/40 bg-surface p-1 text-sm">
            <span className="px-2 text-pin-ink">Delete this trip?</span>
            <button className="btn bg-pin-ink px-3 py-1.5 text-white" onClick={deleteTrip}>Delete</button>
            <button className="btn px-3 py-1.5" onClick={() => setConfirmDelete(false)}>Keep</button>
          </div>
        ) : (
          <button className="btn-ghost px-3" title="Delete trip" aria-label="Delete trip" onClick={() => setConfirmDelete(true)}>🗑️</button>
        )}
      </div>

      <SaveTripDialog
        key={saveOpen ? "open" : "closed"}
        open={saveOpen}
        defaultTitle={displayTitle}
        startDate={trip.start_date}
        days={trip.days}
        budgetLabel={withBudget ? fmtMoney(budget, trip.currency) : "No budget set"}
        emptyDays={emptyDays}
        onClose={() => setSaveOpen(false)}
        onSave={saveTrip}
      />

      {trip.summary && <p className="max-w-3xl text-[15px] leading-relaxed text-ink/85">{trip.summary}</p>}
      {checked.checked > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-leaf-tint px-3 py-1 font-semibold text-sea">✅ All {checked.checked} suggested places checked against live reviews</span>
          <span className="text-muted">Open, rated 4.0+ and reviewed this year · zero made-up places{checked.own ? ` · ${checked.own} added by you` : ""}</span>
        </p>
      )}

      {/* budget + bookings */}
      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        {withBudget ? (
          <div className="card p-4">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold text-brand">💰 Budget</span>
              <span className={clsx("text-right", over ? "font-semibold text-pin-ink" : "text-muted")}>
                {totalLabel(costs, trip.currency)} / {fmtMoney(budget, trip.currency)}
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-2">
              <motion.div className="h-full rounded-full" style={{ background: over ? "var(--pin)" : "var(--leaf)" }} animate={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted">
              {over
                ? `${fmtMoney(total - budget, trip.currency)} over${notCounted}. Try swapping a pricey stop.`
                : costs.priced
                  ? `${fmtMoney(budget - total, trip.currency)} left${notCounted}${costs.missing ? "" : " for treats 🍦"}`
                  : "No price data yet for these places."}
            </p>
          </div>
        ) : (
          <form
            className="card p-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveBudget(Number(new FormData(e.currentTarget).get("budget")));
            }}
          >
            <p className="text-sm font-semibold text-brand">💰 Set a budget</p>
            <p className="mt-1 text-xs text-muted">
              Add what you&apos;d like to spend on food and activities to see how this plan fits.{" "}
              {costs.priced ? `Prices we know so far: ${totalLabel(costs, trip.currency)}.` : "We don't have prices for these places yet."}
            </p>
            <div className="mt-2 flex gap-2">
              <label className="sr-only" htmlFor="trip-budget">Budget in {trip.currency}</label>
              <input id="trip-budget" name="budget" type="number" min={1} step={1} inputMode="numeric" placeholder={`Budget (${trip.currency})`} className="input w-36 py-1.5 text-sm" />
              <button className="btn-primary px-3 py-1.5 text-sm">Save</button>
            </div>
          </form>
        )}
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-brand">🎫 Flights & stays</span>
            <button className="text-xs font-semibold text-brand underline underline-offset-4" onClick={() => setBookingOpen(true)}>+ Add</button>
          </div>
          {bookings.length === 0 ? (
            <p className="mt-2 text-xs text-muted">Paste a confirmation email or upload a PDF and we&apos;ll fill everything in.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {bookings.map((b) => (
                <li key={b.id} className="group flex items-center gap-2 text-sm">
                  <span>{b.type === "flight" ? "✈️" : "🏨"}</span>
                  <span className="flex-1 truncate">
                    <span className="font-medium">{b.type === "flight" ? `${b.origin ?? "?"} → ${b.destination ?? "?"}` : b.provider}</span>
                    <span className="text-muted">
                      {" · "}
                      {b.start_at ? new Date(b.start_at).toLocaleString(LOCALE, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" }) : "date?"}
                      {b.confirmation_no && ` · #${b.confirmation_no}`}
                    </span>
                  </span>
                  <button onClick={() => deleteBooking(b.id)} className="text-muted opacity-0 hover:text-pin-ink focus:opacity-100 group-hover:opacity-100" aria-label="Delete booking">✕</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* tabs */}
      <div className="flex w-fit gap-1 rounded-full border border-line bg-white p-1 text-sm shadow-sm">
        {(["board", "glance"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={clsx("rounded-full px-4 py-1.5 font-semibold", tab === t ? "bg-brand text-on-brand" : "text-muted hover:text-brand")}>
            {t === "board" ? "🗂️ Plan board" : "👀 At a glance"}
          </button>
        ))}
      </div>

      {generating && items.length > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-brand/30 bg-brand/5 px-4 py-3 text-sm">
          <motion.span className="text-xl" animate={{ rotate: [0, 15, -15, 0] }} transition={{ repeat: Infinity, duration: 1.4 }}>🌍</motion.span>
          <span className="font-medium">
            {BUILD_STEPS[buildStep(seconds)].label}… <span className="font-normal text-muted">{seconds}s · {LOADING_LINES[line]}</span>
          </span>
          <StopChips progress={progress} />
        </div>
      )}

      {generating && items.length === 0 ? (
        <div className="card flex flex-col items-center justify-center p-16 text-center">
          <motion.div className="text-6xl" animate={{ rotate: [0, 10, -10, 0], y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>🌍</motion.div>
          <div className="mt-5"><BuildSteps seconds={seconds} /></div>
          <AnimatePresence mode="wait">
            <motion.p key={line} className="mt-4 text-sm text-muted" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              {LOADING_LINES[line]}
            </motion.p>
          </AnimatePresence>
          <div className="mt-4"><StopChips progress={progress} /></div>
          <p className="mt-2 text-xs text-muted" data-build-seconds>{seconds}s · usually under a minute. Good itineraries take research.</p>
        </div>
      ) : items.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl">{trip.status === "error" ? "😕" : "🗺️"}</div>
          <p className="mt-3 font-medium">{trip.status === "error" ? "The last attempt didn't work" : "No plan yet"}</p>
          <button className="btn-primary mt-4" onClick={generate}>✨ Build my itinerary</button>
        </div>
      ) : tab === "board" ? (
        <>
        <BoardTip />
        <Board
          stops={stops}
          dayActions={dayActions}
          onAddIdea={addIdea}
          onAddTour={addTour}
          trip={trip}
          items={items}
          bookings={bookings}
          busyIds={busyIds}
          setItems={setItems}
          persistOrder={persistOrder}
          actions={actions}
          onAddCustom={addCustom}
          pace={pace}
        />
        </>
      ) : (
        <AtAGlance trip={trip} items={items} bookings={bookings} stops={stops} />
      )}

      {items.length > 0 && !generating && <BookYourTrip trip={trip} stops={stops} enabled={partners} homeCountry={homeCountry} />}

      <BookingModal tripId={trip.id} open={bookingOpen} onClose={() => setBookingOpen(false)} onSave={saveBookings} />

      <AnimatePresence>
        {undo && !toast && (
          <motion.div
            className="fixed bottom-[calc(var(--dock)+1rem)] left-1/2 md:bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-sm font-medium text-bg shadow-lg"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
          >
            <span className="max-w-[60vw] truncate">{undo.label}</span>
            <button
              className="rounded-full bg-bg/15 px-3 py-1 font-semibold hover:bg-bg/25"
              onClick={async () => {
                const u = undo;
                setUndo(null);
                await u.run();
              }}
            >
              ↩ Undo
            </button>
          </motion.div>
        )}
        {toast && (
          <motion.div
            className="fixed bottom-[calc(var(--dock)+1rem)] left-1/2 md:bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-bg shadow-lg"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StopChips({ progress }: { progress: { name: string; state: "waiting" | "building" | "done" | "error" }[] | null }) {
  if (!progress || progress.length < 2) return null;
  const icon = { waiting: "·", building: "⏳", done: "✓", error: "⚠️" } as const;
  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      {progress.map((p, i) => (
        <span
          key={i}
          className={clsx(
            "rounded-full px-2.5 py-0.5 text-xs font-medium",
            p.state === "done" ? "bg-sea/15 text-sea" : p.state === "error" ? "bg-pin-tint text-pin-ink" : p.state === "building" ? "bg-brand/10 text-brand" : "bg-surface-2 text-muted",
          )}
        >
          {icon[p.state]} {p.name}
        </span>
      ))}
    </div>
  );
}

/** One-time hints for the board; dismissed per browser. */
function BoardTip() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      setShow(localStorage.getItem("bl-board-tip") !== "done" && localStorage.getItem("wl-board-tip") !== "done");
    } catch {
      setShow(true);
    }
  }, []);
  if (!show) return null;
  return (
    <div className="mb-3 flex items-start gap-3 rounded-2xl border border-sky/30 bg-sky/5 px-4 py-3 text-sm">
      <span className="text-lg">👋</span>
      <p className="flex-1">
        <b>Make it yours:</b> drag any card to another day (or tap 📅) · 🔒 lock favourites before regenerating · ⋯ on a day to rebuild it ·
        💡 more ideas below the board · ↩ undo is always there.
      </p>
      <button
        className="text-muted hover:text-ink"
        aria-label="Dismiss tips"
        onClick={() => {
          setShow(false);
          try {
            localStorage.setItem("bl-board-tip", "done");
          } catch {}
        }}
      >
        ✕
      </button>
    </div>
  );
}
