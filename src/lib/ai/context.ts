import { reconciliations, entities, currentPeriod } from "@/lib/mock/data";
import { useExceptions } from "@/lib/stores/exceptions";
import { supabase } from "@/integrations/supabase/client";

export interface CopilotSource {
  id: string;                       // short stable id used in [ref:id]
  type: "run" | "exception" | "audit";
  label: string;                    // headline shown on the pill
  detail: string;                   // 1-line context shown in popover/list
  href?: string;                    // app deep link
  meta?: Record<string, unknown>;   // raw row, for hover/debug
}

const short = (uuid: string) => uuid.replace(/-/g, "").slice(0, 8);

/**
 * Builds a compact, RLS-scoped operational snapshot for the Copilot.
 * Pulls from the user's active org via Supabase (reconciliation_runs,
 * tenant_exceptions, audit_events) and falls back to mock seeds if those
 * tables are empty so the assistant always has something to talk about.
 */
export async function buildOperationalContext(): Promise<{ context: string; sources: CopilotSource[] }> {
  const sources: CopilotSource[] = [];

  // Live org-scoped data via RLS
  const [runsRes, excRes, auditRes] = await Promise.all([
    supabase
      .from("reconciliation_runs")
      .select("id, ran_at, match_count, exact, fuzzy, mm, suggested, unmatched, avg_confidence")
      .order("ran_at", { ascending: false })
      .limit(8),
    supabase
      .from("tenant_exceptions")
      .select("id, title, category, severity, status, amount, created_at, assignee")
      .neq("status", "resolved")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("audit_events")
      .select("id, action, target, actor_label, created_at, details")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const runs = runsRes.data ?? [];
  const exceptions = excRes.data ?? [];
  const audits = auditRes.data ?? [];

  // ---- Reconciliation runs ----
  const runLines = runs.map((r) => {
    const sid = short(r.id);
    sources.push({
      id: sid,
      type: "run",
      label: `Run ${sid}`,
      detail: `${r.match_count} matched · ${r.unmatched} unmatched · ${r.avg_confidence}% avg confidence`,
      href: "/reconciliations",
      meta: r,
    });
    const when = r.ran_at ? new Date(r.ran_at).toISOString().slice(0, 10) : "—";
    return `  - [ref:${sid}] ${when} · ${r.match_count} matched (${r.exact} exact / ${r.fuzzy} fuzzy / ${r.mm} m2m), ${r.unmatched} unmatched, ${r.avg_confidence}% avg confidence`;
  });

  // ---- Open exceptions (live) ----
  const excLines = exceptions.map((e) => {
    const sid = short(e.id);
    sources.push({
      id: sid,
      type: "exception",
      label: `Exception ${sid}`,
      detail: `${e.title} · ${e.severity} · $${Number(e.amount ?? 0).toLocaleString()}`,
      href: `/exceptions?focus=${e.id}`,
      meta: e,
    });
    const amt = e.amount != null ? `$${Number(e.amount).toLocaleString()}` : "—";
    return `  - [ref:${sid}] (${e.severity}/${e.status}) ${e.title} · ${e.category ?? "uncategorized"} · ${amt}`;
  });

  // ---- Audit events ----
  const auditLines = audits.map((a) => {
    const sid = short(a.id);
    sources.push({
      id: sid,
      type: "audit",
      label: `Audit ${sid}`,
      detail: `${a.action}${a.target ? ` → ${a.target}` : ""}${a.actor_label ? ` · ${a.actor_label}` : ""}`,
      href: "/audit",
      meta: a,
    });
    const when = a.created_at ? new Date(a.created_at).toISOString().slice(0, 16).replace("T", " ") : "—";
    return `  - [ref:${sid}] ${when} · ${a.action}${a.target ? ` → ${a.target}` : ""}${a.actor_label ? ` · by ${a.actor_label}` : ""}`;
  });

  // ---- Mock fallback (planning seed) — only used to colour the close picture
  const mockExc = useExceptions.getState().items;
  const totalTx = reconciliations.reduce((a, r) => a + r.total, 0);
  const matched = reconciliations.reduce((a, r) => a + r.matched, 0);
  const completed = reconciliations.filter((r) => r.status === "complete").length;
  const blocked = reconciliations.filter((r) => r.status === "blocked").length;
  const breached = reconciliations.filter((r) => r.hoursToSla < 0).length;
  const autoMatchRate = totalTx > 0 ? ((matched / totalTx) * 100).toFixed(1) : "0";

  const byEntity = entities.map((e) => {
    const recs = reconciliations.filter((r) => r.entity === e.code);
    const done = recs.filter((r) => r.status === "complete").length;
    const exc = recs.reduce((a, r) => a + r.exceptions, 0);
    const exposure = recs.reduce((a, r) => a + (r.exceptions > 0 ? r.value * 0.04 : 0), 0);
    const breach = recs.some((r) => r.hoursToSla < 0);
    return `  - ${e.code} (${e.region}): ${done}/${recs.length} recs done, ${exc} exceptions, ~$${(exposure / 1000).toFixed(0)}K exposure${breach ? ", SLA BREACHED" : ""}`;
  }).join("\n");

  const fallbackExc = mockExc
    .filter((e) => e.status !== "resolved")
    .sort((a, b) => b.impact - a.impact)
    .slice(0, 5)
    .map((e) => `  - ${e.id} (${e.entity}, ${e.priority}): ${e.title} · $${e.impact.toLocaleString()} ${e.currency} · ${e.ageDays}d old`)
    .join("\n");

  const liveBlock = (runLines.length || excLines.length || auditLines.length)
    ? `

LIVE DATA (cite these with [ref:id] markers):

RECONCILIATION RUNS (${runLines.length}):
${runLines.join("\n") || "  (none)"}

OPEN EXCEPTIONS (${excLines.length}):
${excLines.join("\n") || "  (none)"}

RECENT AUDIT EVENTS (${auditLines.length}):
${auditLines.join("\n") || "  (none)"}`
    : "";

  const context = `Period: ${currentPeriod}
Close readiness: 73/100 (planning estimate)
Reconciliations (planning seed): ${reconciliations.length} total, ${completed} complete, ${blocked} blocked, ${breached} SLA-breached
Auto-match rate (planning): ${autoMatchRate}%

ENTITY HEALTH:
${byEntity}

PLANNING-SEED OPEN EXCEPTIONS:
${fallbackExc || "  (none)"}${liveBlock}`;

  return { context, sources };
}
