import { NextResponse } from "next/server";
import { z } from "zod";
import { ai } from "@/lib/ai";
import { withGeminiLog } from "@/lib/ai/call-log";
import { classify, dupCategory, ideasFrom } from "@/lib/ai/rules";
import { replaceDuplicateRows } from "@/lib/ai/dedupe";
import { fixLongHops, kindOfCategory, nearMap, stopCentre } from "@/lib/ai/nearby";
import { errorResponse, jsonError, loadProfile, loadTaste, requireUser } from "@/lib/api";
import { FOOD_ACTIVITY_SHARE, stopStartDays } from "@/lib/itinerary";
import type { BookingRow, ItineraryItemRow, TripRow, TripStopRow } from "@/lib/schemas";
import { journeyCard } from "@/lib/journey-card";
import { toursNear } from "@/lib/viator";
import { fitTours, pickTours, tourRow } from "@/lib/tour-picks";
import { LIMIT_MESSAGES, claimUsage, placesCapHitToday } from "@/lib/usage";
import { hasBudget, settleCost } from "@/lib/prices";
import type { VettedPlace } from "@/lib/places";

export const maxDuration = 300; // research + planning can take a while when the AI is slow

/**
 * Body: { trip_id, stop_id?, day_index? }
 * - stop_id (multi-stop trips): builds only that stop's days at the stop's offset. Stops can run in parallel:
 *   each writes only its own items, day titles and ideas (on its trip_stops row).
 * - day_index (with stop_id): rebuilds just that one day, keeping locked cards and avoiding places already in the trip.
 * - neither (older single-destination trips): builds the whole trip as before.
 */
const Body = z.object({
  trip_id: z.string().uuid(),
  stop_id: z.string().uuid().optional(),
  day_index: z.number().int().min(0).optional(),
});

export async function POST(req: Request) {
  const t0 = Date.now();
  const { supabase, user } = await requireUser();
  if (!user) return jsonError("Not signed in", 401);

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return jsonError("trip_id required");
  const { trip_id: tripId, stop_id: stopId, day_index: onlyDay } = body.data;

  const { data: trip } = await supabase.from("trips").select("*").eq("id", tripId).single<TripRow>();
  if (!trip) return jsonError("Trip not found", 404);

  let stop: TripStopRow | null = null;
  let offset = 0;
  if (stopId) {
    const { data: stops } = await supabase.from("trip_stops").select("*").eq("trip_id", tripId).returns<TripStopRow[]>();
    const placed = stopStartDays(stops ?? []).find((s) => s.stop.id === stopId);
    if (!placed) return jsonError("Stop not found", 404);
    stop = placed.stop;
    offset = placed.start;
    if (onlyDay != null && (onlyDay < placed.start || onlyDay > placed.end)) return jsonError("That day isn't part of this stop");
  }
  const single = stop && onlyDay != null;

  // daily limits: a whole-trip build counts once however many stops it has; a one-day rebuild counts as a rebuild
  const kind = single ? "rebuild" : "trip";
  if (!(await claimUsage(supabase, kind, single ? undefined : tripId))) return jsonError(LIMIT_MESSAGES[kind], 429);

  if (!single) await supabase.from("trips").update({ status: "generating" }).eq("id", tripId);

  try {
    const [baseProfile, taste, { data: bookings }, { data: existing }] = await Promise.all([
      loadProfile(supabase, user.id),
      loadTaste(supabase),
      supabase.from("bookings").select("*").eq("trip_id", tripId).returns<BookingRow[]>(),
      supabase
        .from("itinerary_items")
        .select("id, place_id, title, address, day_index, locked, stop_id, category, booking_url, sort_order, time_slot, review_count, duration_min, lat, lng")
        .eq("trip_id", tripId)
        .returns<Pick<ItineraryItemRow, "id" | "place_id" | "title" | "address" | "day_index" | "locked" | "stop_id" | "category" | "booking_url" | "sort_order" | "time_slot" | "review_count" | "duration_min" | "lat" | "lng">[]>(),
    ]);
    const bookingsNote = (bookings ?? [])
      .map((b) =>
        b.type === "flight"
          ? `- Flight ${b.origin} → ${b.destination}, departs ${b.start_at}, arrives ${b.end_at}`
          : `- Hotel ${b.provider} at ${b.address}, check-in ${b.start_at}, check-out ${b.end_at}`,
      )
      .join("\n");

    // Single-day rebuild: don't repeat anything that stays in the trip.
    const keep = (existing ?? []).filter((i) => !single || i.day_index !== onlyDay || i.locked);
    // Cards that survive this build (locked ones, other stops, other days): a place is never listed twice in a trip.
    const staying = (existing ?? []).filter((i) => i.locked || (!!stop && i.stop_id !== stop.id) || (!!single && i.day_index !== onlyDay));
    // never repeat places they rated 👎 on past trips; lean towards the kinds of places they rated 👍
    const exclude = [...new Set([...staying.map((i) => i.place_id).filter((x): x is string => !!x), ...taste.avoid])];
    const profile = taste.loved.length
      ? { ...baseProfile, interests: [...new Set([...baseProfile.interests, ...taste.loved.map((c) => `${c} (loved on past trips)`)])] }
      : baseProfile;

    const firstDay = single ? onlyDay! : offset;
    // The journey into this stop happens on its first day: plan that day lighter and show it as a card.
    const arrival = stop?.arrival ?? null;
    const arrivalToday = !!arrival && (!single || onlyDay === offset);
    const daysToBuild = single ? 1 : stop ? stop.days : trip.days;
    // No budget entered (saved as 0): prices can't be scaled from it, so unknown prices stay unknown, never 0.
    const budgetKnown = hasBudget(trip.budget);
    const perDayBudget = stop
      ? (Number(stop.budget ?? (Number(trip.budget) / trip.days) * stop.days) * FOOD_ACTIVITY_SHARE) / stop.days
      : Number(trip.budget) / trip.days;
    const request = stop
      ? {
          destination: [stop.place_name, stop.country_name].filter(Boolean).join(", "),
          days: daysToBuild,
          // trip budgets include the stay; the itinerary only plans food + activities
          budget: Math.max(1, Math.round(perDayBudget * daysToBuild)),
          budget_known: budgetKnown,
          centre: stop.lat != null && stop.lng != null ? { lat: stop.lat, lng: stop.lng } : null,
          currency: trip.currency,
          start_date: trip.start_date ? addDays(trip.start_date, firstDay) : null,
          exclude_place_ids: exclude,
          ...(arrivalToday
            ? { arrival_travel_min: arrival!.option.durationMin, arrival_note: `${arrival!.option.title} from ${arrival!.from}` }
            : {}),
        }
      : { destination: trip.destination, days: trip.days, budget: Math.max(1, Number(trip.budget) || 0), budget_known: budgetKnown, centre: null, currency: trip.currency, start_date: trip.start_date, exclude_place_ids: exclude };

    const tAi = Date.now();
    // Bookable tours are looked up while the AI plans (whole-stop builds only); any Viator trouble just means no tours.
    const toursP = stop && !single ? toursNear(stop.place_name, stop.lat, stop.lng, trip.currency) : Promise.resolve([]);
    const [{ itinerary, places, fallback, provider }, tours] = await Promise.all([
      withGeminiLog(supabase, () => ai.generateItinerary(profile, request, bookingsNote || undefined)),
      toursP,
    ]);
    const aiMs = Date.now() - tAi;

    // Today's Google cost cap reached and nothing cached for this place: say so instead of wiping the plan.
    if (!itinerary.days.some((d) => d.activities.length) && placesCapHitToday()) {
      if (!single) await supabase.from("trips").update({ status: existing?.length ? "ready" : "error" }).eq("id", tripId);
      return jsonError("We've reached today's limit for checking places live, so we couldn't find fresh places here. Please try again tomorrow 🙏", 503);
    }

    // Replace unlocked items in scope (one day / one stop / whole trip); locked ones always stay.
    let del = supabase.from("itinerary_items").delete().eq("trip_id", tripId).eq("locked", false);
    if (stop) del = del.eq("stop_id", stop.id);
    if (single) del = del.eq("day_index", onlyDay!);
    await del;

    // In a single-day rebuild, new cards go after any locked ones on that day.
    const lockedCount = single ? (existing ?? []).filter((i) => i.day_index === onlyDay && i.locked).length : 0;
    let rows = itinerary.days.flatMap((day) =>
      day.activities.map((a, i) => {
        const p = a.place_id ? places.get(a.place_id) : undefined;
        return {
          trip_id: tripId,
          stop_id: stop?.id ?? null,
          day_index: day.day_index + firstDay,
          sort_order: (lockedCount + i + 1) * 10,
          time_slot: a.time_slot,
          title: p?.name && !a.title ? p.name : a.title,
          emoji: a.emoji,
          category: a.category,
          place_id: a.place_id || null,
          address: p?.address ?? null,
          rating: p?.rating ?? null,
          review_count: p?.review_count ?? null,
          est_cost: settleCost(a.est_cost, p?.price_level, budgetKnown, a.category),
          duration_min: a.duration_min,
          lat: p?.lat ?? null,
          lng: p?.lng ?? null,
          why_for_you: a.why_for_you,
        };
      }),
    );
    // Final check: no hop over an hour inside a day. Swaps use places already fetched (no extra Google calls);
    // locked cards and journey cards never move. Anything that can't be swapped goes back to "More places".
    const centre = stopCentre([...places.values()], request.centre);
    const inScope = (d: number) => d >= firstDay && d < firstDay + daysToBuild;
    const taken = new Set([...rows.map((r) => r.place_id), ...keep.map((i) => i.place_id), ...exclude].filter((x): x is string => !!x));
    const hops = fixLongHops({
      movable: rows,
      fixed: keep.filter((i) => i.locked && inScope(i.day_index) && i.category !== "transport"),
      pool: [...nearMap(places, centre).values()].filter((p) => !taken.has(p.place_id)),
      used: taken,
      kindOf: kindOfCategory,
      placeKind: (p) => classify(p).role,
      toItem: (p, was) => hopsSwap(p, was),
    });
    /** A fetched place taking over a card's slot (same day, time and length). */
    function hopsSwap<R extends (typeof rows)[number]>(p: VettedPlace, was: R): R {
      const c = classify(p);
      return {
          ...was,
          title: p.name,
          emoji: c.emoji,
          category: c.category,
          place_id: p.place_id,
          address: p.address,
          rating: p.rating,
          review_count: p.review_count,
          est_cost: settleCost(null, p.price_level, budgetKnown, c.category),
          lat: p.lat,
          lng: p.lng,
          why_for_you: `Close to the rest of this day: ⭐ ${p.rating} from ${p.review_count.toLocaleString("en-GB")} reviews.`,
        };
    }
    rows = hops.items;

    // Same place under two names (or already elsewhere in the trip): swap for another fetched place of the same kind.
    const dupes = replaceDuplicateRows({
      rows,
      staying: staying.filter((i) => i.category !== "transport"),
      pool: [...nearMap(places, centre).values()].filter((p) => !taken.has(p.place_id)),
      categoryOf: dupCategory,
      kindOf: (p) => ("type" in p ? classify(p as never).role : kindOfCategory(p.category)),
      toItem: (p, was) => hopsSwap(p, was),
    });
    rows = dupes.rows;

    // ✨ Tours picked for this traveller go straight into the days, making room where needed.
    let tourRows: ReturnType<typeof tourRow>[] = [];
    if (stop && !single && tours.length) {
      const { data: allStops } = await supabase.from("trip_stops").select("place_name").eq("trip_id", tripId);
      const fits = fitTours(tours, { ...profile, budget_style: trip.budget_style ?? profile.budget_style }, {
        perDayBudget,
        currency: trip.currency,
        already: (existing ?? []).map((i) => i.booking_url ?? "").filter(Boolean),
        otherStopNames: (allStops ?? []).map((x) => x.place_name as string),
        stopName: stop.place_name,
      });
      const lockedHere = keep.filter((i) => i.stop_id === stop!.id && i.locked);
      const planRows = [
        ...rows.map((r) => ({ ...r, movable: true })),
        ...lockedHere.map((i) => ({ ...i, movable: false })),
      ];
      const picks = pickTours({
        fits,
        rows: planRows,
        days: Array.from({ length: stop.days }, (_, k) => offset + k),
        themes: itinerary.days.map((d) => ({ day_index: d.day_index + firstDay, theme: d.theme, neighborhood: d.neighborhood })),
        arrivalDay: arrival ? offset : null,
        pace: profile.pace,
      });
      const drop = new Set(picks.flatMap((p) => p.replaces).filter((i) => i < rows.length));
      rows = rows.filter((_, i) => !drop.has(i));
      tourRows = picks.map((p) =>
        tourRow(p.fit.exp, { trip_id: tripId, stop_id: stop!.id, day_index: p.day, sort_order: p.sort_order, time_slot: p.slot, tripCurrency: trip.currency, why: p.reason }),
      );
    }

    if (rows.length || tourRows.length) {
      const { error } = await supabase.from("itinerary_items").insert([...rows, ...tourRows]);
      if (error) throw new Error(error.message);
    }

    // Journey card at the top of the stop's first day (locked, so regenerating keeps it).
    const hasJourneyCard = (existing ?? []).some((i) => i.stop_id === stop?.id && i.category === "transport");
    if (stop && arrival && !single && !hasJourneyCard) {
      const o = arrival.option;
      await supabase.from("itinerary_items").insert(journeyCard(tripId, stop.id, offset, arrival.from, stop.place_name, o));
    }

    const newThemes = itinerary.days.map((d) => ({ day_index: d.day_index + firstDay, theme: d.theme, neighborhood: d.neighborhood }));
    const usedIds = new Set([...keep.map((i) => i.place_id), ...rows.map((r) => r.place_id)].filter((x): x is string => !!x));

    if (stop) {
      // Each stop owns its themes + ideas, so parallel stop builds never overwrite each other.
      const themes = single
        ? [...(stop.day_themes ?? []).filter((t) => t.day_index !== onlyDay), ...newThemes].sort((a, b) => a.day_index - b.day_index)
        : newThemes;
      const freshIdeas = ideasFrom(places, usedIds, 15, centre);
      const ideas = single ? mergeIdeas(stop.ideas ?? [], freshIdeas, usedIds) : freshIdeas;
      const { error } = await supabase.from("trip_stops").update({ day_themes: themes, ideas }).eq("id", stop.id);
      if (error && !/day_themes|ideas/.test(error.message)) throw new Error(error.message);
      if (error) {
        // Database update 004 not applied yet: fall back to the trip-level themes (works, but not parallel-safe).
        const { data: fresh } = await supabase.from("trips").select("day_themes").eq("id", tripId).single<Pick<TripRow, "day_themes">>();
        const merged = [...(fresh?.day_themes ?? []).filter((t) => !newThemes.some((n) => n.day_index === t.day_index)), ...newThemes];
        await supabase.from("trips").update({ day_themes: merged.sort((a, b) => a.day_index - b.day_index) }).eq("id", tripId);
      }
      if (!single) await supabase.from("trips").update({ status: "ready" }).eq("id", tripId);
    } else {
      await supabase
        .from("trips")
        .update({ status: "ready", day_themes: newThemes, cover_emoji: itinerary.cover_emoji, summary: itinerary.summary })
        .eq("id", tripId);
    }

    const timings = { total_ms: Date.now() - t0, ai_ms: aiMs };
    if (hops.fixes.length) console.log(`[generate] long hops fixed: ${JSON.stringify(hops.fixes)}`);
    if (dupes.removed.length) console.log(`[generate] duplicates replaced: ${JSON.stringify(dupes.removed)}`);
    console.log(
      `[generate] ${stop ? stop.place_name : trip.destination}${single ? ` day ${onlyDay! + 1}` : ""} · ${provider}${fallback ? " (fallback)" : ""} · ai ${aiMs}ms · total ${timings.total_ms}ms`,
    );
    return NextResponse.json({ ok: true, fallback, provider, summary: itinerary.summary, timings, hop_fixes: hops.fixes.length, duplicates_replaced: dupes.removed.length });
  } catch (err) {
    if (!single) await supabase.from("trips").update({ status: "error" }).eq("id", tripId);
    return errorResponse(err);
  }
}

function addDays(isoDate: string, n: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Keep earlier ideas that are still unused, add new ones, best first, no duplicates. */
function mergeIdeas<T extends { place_id: string; rating: number }>(old: T[], fresh: T[], used: Set<string>) {
  const seen = new Set<string>();
  return [...fresh, ...old]
    .filter((i) => !used.has(i.place_id) && !seen.has(i.place_id) && seen.add(i.place_id))
    .slice(0, 20);
}
