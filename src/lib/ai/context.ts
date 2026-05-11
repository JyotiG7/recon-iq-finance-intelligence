import { reconciliations, entities, currentPeriod } from "@/lib/mock/data";
import { useExceptions } from "@/lib/stores/exceptions";

/**
 * Builds a compact, pricing-friendly operational snapshot for the Copilot.
 * Safe to call from anywhere; reads from zustand stores + mock seeds.
 */
export function buildOperationalContext(): string {
  const exc = useExceptions.getState().items;
  const totalTx = reconciliations.reduce((a, r) => a + r.total, 0);
  const matched = reconciliations.reduce((a, r) => a + r.matched, 0);
  const exceptionsTotal = reconciliations.reduce((a, r) => a + r.exceptions, 0);
  const completed = reconciliations.filter((r) => r.status === "complete").length;
  const blocked = reconciliations.filter((r) => r.status === "blocked").length;
  const breached = reconciliations.filter((r) => r.hoursToSla < 0).length;
  const autoMatchRate = ((matched / totalTx) * 100).toFixed(1);

  const byEntity = entities.map((e) => {
    const recs = reconciliations.filter((r) => r.entity === e.code);
    const done = recs.filter((r) => r.status === "complete").length;
    const exception = recs.reduce((a, r) => a + r.exceptions, 0);
    const exposure = recs.reduce((a, r) => a + (r.exceptions > 0 ? r.value * 0.04 : 0), 0);
    const breach = recs.some((r) => r.hoursToSla < 0);
    return `  - ${e.code} (${e.region}): ${done}/${recs.length} recs done, ${exception} exceptions, ~$${(exposure / 1000).toFixed(0)}K exposure${breach ? ", SLA BREACHED" : ""}`;
  }).join("\n");

  const topExceptions = exc
    .filter((e) => e.status !== "resolved")
    .sort((a, b) => b.impact - a.impact)
    .slice(0, 5)
    .map((e) => `  - ${e.id} (${e.entity}, ${e.priority}): ${e.title} · $${e.impact.toLocaleString()} ${e.currency} · ${e.ageDays}d old`)
    .join("\n");

  return `Period: ${currentPeriod}
Close readiness: 73/100 (AI estimate)
Reconciliations: ${reconciliations.length} total, ${completed} complete, ${blocked} blocked, ${breached} SLA-breached
Auto-match rate: ${autoMatchRate}%
Open exceptions: ${exceptionsTotal} totaling estimated $2.41M financial impact

ENTITY HEALTH:
${byEntity}

TOP OPEN EXCEPTIONS:
${topExceptions || "  (none)"}`;
}
