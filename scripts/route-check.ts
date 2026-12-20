/**
 * Route check: flags any /guides/<country> route ("How many days do you need") that is more than 25% longer
 * than the shortest possible order of the same places.
 *
 *   node --no-warnings scripts/route-check.ts          # flagged guides only
 *   node --no-warnings scripts/route-check.ts --all    # every guide
 *
 * Distances are straight lines between the places (no roads or ferries), and the shortest order may start and
 * end anywhere. The route's places and days come from the same rule as suggestedRoute() in guide-page.ts:
 * popularity order until the ideal days run out, then the travel order in route-order.ts.
 * Exits 1 if any guide is flagged.
 */
import { COUNTRIES, type Country, type Highlight } from "../lib/guide/destinations.ts";
import { km } from "../lib/route.ts";
import { inTravelOrder } from "../lib/guide/route-order.ts";

const LIMIT = 1.25;

/** Same picking rule as suggestedRoute() (guide-page.ts), kept import-free so plain `node` can run this. */
function routePlaces(c: Country): Highlight[] {
  const out: Highlight[] = [];
  let left = c.days.ideal;
  const ordered = [...c.highlights].sort((a, b) => (a.name === c.gateway ? -1 : b.name === c.gateway ? 1 : 0));
  for (const h of ordered) {
    if (left <= 0) break;
    out.push(h);
    left -= Math.min(h.days, left);
  }
  return inTravelOrder(c.id, out);
}

const length = (pts: Highlight[]) => pts.slice(1).reduce((sum, p, i) => sum + km(pts[i], p), 0);

/** Shortest open path through all the points (exact; guides have at most ~9 route places), optionally from a fixed start. */
function shortest(pts: Highlight[], start?: Highlight): { km: number; order: Highlight[] } {
  let best = { km: Infinity, order: pts };
  const used = pts.map((p) => p === start);
  const path: Highlight[] = start ? [start] : [];
  const walk = (soFar: number) => {
    if (soFar >= best.km) return;
    if (path.length === pts.length) {
      best = { km: soFar, order: [...path] };
      return;
    }
    for (let i = 0; i < pts.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      const add = path.length ? km(path[path.length - 1], pts[i]) : 0;
      path.push(pts[i]);
      walk(soFar + add);
      path.pop();
      used[i] = false;
    }
  };
  walk(0);
  return best;
}

export function checkRoutes() {
  return COUNTRIES.map((c) => {
    const route = routePlaces(c);
    const now = length(route);
    const best = route.length > 1 ? shortest(route) : { km: now, order: route };
    const ratio = best.km > 0 ? now / best.km : 1;
    const gateway = route.find((h) => h.name === c.gateway);
    const fromGateway = gateway && route.length > 1 ? shortest(route, gateway) : null;
    return {
      id: c.id, route: route.map((h) => h.name), km: Math.round(now), bestKm: Math.round(best.km), best: best.order.map((h) => h.name), ratio, flagged: ratio > LIMIT,
      fromGateway: fromGateway && { km: Math.round(fromGateway.km), order: fromGateway.order.map((h) => h.name) },
    };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = process.argv.includes("--all");
  const results = checkRoutes();
  const flagged = results.filter((r) => r.flagged).sort((a, b) => b.ratio - a.ratio);
  for (const r of all ? [...results].sort((a, b) => b.ratio - a.ratio) : flagged) {
    const pct = Math.round((r.ratio - 1) * 100);
    console.log(`${r.flagged ? "❌" : "✅"} ${r.id}: ${r.km} km, ${pct}% over the shortest (${r.bestKm} km)`);
    console.log(`     route:    ${r.route.join(" → ")}`);
    if (r.flagged || all) console.log(`     shortest: ${r.best.join(" → ")}`);
    if (r.flagged && r.fromGateway && r.fromGateway.order.join() !== r.best.join()) {
      console.log(`     shortest from the gateway: ${r.fromGateway.order.join(" → ")} (${r.fromGateway.km} km, ${Math.round((r.fromGateway.km / r.bestKm - 1) * 100)}% over)`);
    }
  }
  console.log(`\nChecked ${results.length} guides: ${flagged.length ? `❌ ${flagged.length} over ${Math.round((LIMIT - 1) * 100)}% longer than the shortest order` : "✅ none over 25% longer than the shortest order"}`);
  process.exit(flagged.length ? 1 : 0);
}
