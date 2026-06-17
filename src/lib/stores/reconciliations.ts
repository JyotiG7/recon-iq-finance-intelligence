import { create } from "zustand";
import { persist } from "zustand/middleware";
import { reconciliations as seed } from "@/lib/mock/data";
import type { ReconciliationSummary, ReconType, EntityCode, ReconStatus } from "@/lib/types";
import { nextPeriod, currentMonthPeriod } from "./orgMetadata";
import { supabase } from "@/integrations/supabase/client";
import { useEngineStats } from "./engineStats";
import { useExceptions } from "./exceptions";

interface CreateInput {
  name: string;
  entity: EntityCode | string;
  type: ReconType;
  period?: string;
  owner: string;
  currency: string;
  slaHours?: number;
  approvalHierarchy?: "single" | "two_level" | "three_level";
  parentEntity?: string;
  taxId?: string;
}

interface RunResult {
  matched: number;
  total: number;
  exceptions?: number;
  status?: ReconStatus;
  lastRun?: string;
  value?: number;
}

// Extended summary with backend identifiers (kept loose so existing summary type stays unchanged).
type StoredRecon = ReconciliationSummary & {
  dbId?: string;
  organizationId?: string;
  approvalHierarchy?: string;
  parentEntity?: string;
  taxId?: string;
};

interface OrgContext {
  orgId: string | null;
  isDemo: boolean;
  isSuperAdmin: boolean;
}

interface ReconState {
  items: StoredRecon[];
  selectedId: string | null;
  detailFullWidth: boolean;
  orgContext: OrgContext;
  hydrated: boolean;
  setOrgContext: (ctx: OrgContext) => void;
  hydrate: () => Promise<void>;
  create: (input: CreateInput) => StoredRecon;
  update: (id: string, patch: Partial<ReconciliationSummary>) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  select: (id: string | null) => void;
  setDetailFullWidth: (v: boolean) => void;
  applyRunResult: (id: string, result: RunResult) => void;
  setStatus: (id: string, status: ReconStatus) => void;
  closeAndRollover: (id: string) => StoredRecon | null;
  reset: () => void;
}

// Parse a "Mon YYYY" period into YYMM ("May 2026" -> "2605"). Falls back to current month.
const periodToYYMM = (period?: string): string => {
  if (period) {
    const d = new Date(`${period} 01`);
    if (!Number.isNaN(d.getTime())) {
      return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}`;
    }
  }
  const now = new Date();
  return `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const nextDisplayId = (items: StoredRecon[], period?: string) => {
  const yymm = periodToYYMM(period);
  const prefix = `REC-${yymm}-`;
  const max = items
    .map((r) => r.id)
    .filter((id) => id.startsWith(prefix))
    .map((id) => parseInt(id.slice(prefix.length), 10))
    .filter((n) => !Number.isNaN(n))
    .reduce((a, b) => Math.max(a, b), 0);
  const seq = String(max + 1).padStart(3, "0");
  return `${prefix}${seq}`;
};

// ---- DB <-> store mappers ----
type DbRow = {
  id: string;
  organization_id: string;
  display_id: string;
  name: string;
  entity: string;
  type: string;
  period: string;
  status: string;
  owner: string;
  currency: string;
  sla_hours: number;
  hours_to_sla: number;
  matched: number;
  total: number;
  exceptions: number;
  value: number | string;
  last_run: string;
  approval_hierarchy: string | null;
  parent_entity: string | null;
  tax_id: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

const fromDb = (r: DbRow): StoredRecon => {
  const lastRunIso = r.last_run && /^\d{4}-\d{2}-\d{2}T/.test(r.last_run) ? r.last_run : undefined;
  return {
    id: r.display_id,
    dbId: r.id,
    organizationId: r.organization_id,
    name: r.name,
    entity: r.entity as EntityCode,
    type: r.type as ReconType,
    period: r.period,
    status: r.status as ReconStatus,
    owner: r.owner,
    currency: r.currency,
    slaHours: r.sla_hours,
    hoursToSla: r.hours_to_sla,
    matched: r.matched,
    total: r.total,
    exceptions: r.exceptions,
    value: Number(r.value ?? 0),
    lastRun: r.last_run,
    lastRunAt: lastRunIso,
    createdAt: r.created_at ?? undefined,
    ...(r.approval_hierarchy ? { approvalHierarchy: r.approval_hierarchy } : {}),
    ...(r.parent_entity ? { parentEntity: r.parent_entity } : {}),
    ...(r.tax_id ? { taxId: r.tax_id } : {}),
  };
};

const toDbInsert = (r: StoredRecon, orgId: string) => ({
  organization_id: orgId,
  display_id: r.id,
  name: r.name,
  entity: r.entity,
  type: r.type,
  period: r.period,
  status: r.status,
  owner: r.owner,
  currency: r.currency,
  sla_hours: r.slaHours,
  hours_to_sla: r.hoursToSla,
  matched: r.matched,
  total: r.total,
  exceptions: r.exceptions,
  value: r.value,
  last_run: r.lastRun,
  approval_hierarchy: r.approvalHierarchy ?? null,
  parent_entity: r.parentEntity ?? null,
  tax_id: r.taxId ?? null,
});

const toDbPatch = (patch: Partial<StoredRecon>) => {
  const out: Record<string, unknown> = {};
  if (patch.id !== undefined) out.display_id = patch.id;
  if (patch.name !== undefined) out.name = patch.name;
  if (patch.entity !== undefined) out.entity = patch.entity;
  if (patch.type !== undefined) out.type = patch.type;
  if (patch.period !== undefined) out.period = patch.period;
  if (patch.status !== undefined) out.status = patch.status;
  if (patch.owner !== undefined) out.owner = patch.owner;
  if (patch.currency !== undefined) out.currency = patch.currency;
  if (patch.slaHours !== undefined) out.sla_hours = patch.slaHours;
  if (patch.hoursToSla !== undefined) out.hours_to_sla = patch.hoursToSla;
  if (patch.matched !== undefined) out.matched = patch.matched;
  if (patch.total !== undefined) out.total = patch.total;
  if (patch.exceptions !== undefined) out.exceptions = patch.exceptions;
  if (patch.value !== undefined) out.value = patch.value;
  if (patch.lastRun !== undefined) out.last_run = patch.lastRun;
  if (patch.approvalHierarchy !== undefined) out.approval_hierarchy = patch.approvalHierarchy ?? null;
  if (patch.parentEntity !== undefined) out.parent_entity = patch.parentEntity ?? null;
  if (patch.taxId !== undefined) out.tax_id = patch.taxId ?? null;
  return out;
};

// Fire-and-forget DB sync; failures are logged but don't block the UI.
const syncInsert = async (r: StoredRecon, orgId: string, onIdResolved: (dbId: string) => void) => {
  try {
    const { data, error } = await supabase
      .from("reconciliations" as never)
      .insert(toDbInsert(r, orgId) as never)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    const dbId = (data as { id?: string } | null)?.id;
    if (dbId) onIdResolved(dbId);
  } catch (e) {
    console.error("[reconciliations] insert failed", e);
  }
};

const syncUpdate = async (dbId: string, patch: Partial<StoredRecon>) => {
  try {
    const body = toDbPatch(patch);
    if (Object.keys(body).length === 0) return;
    const { error } = await supabase.from("reconciliations" as never).update(body as never).eq("id", dbId);
    if (error) throw error;
  } catch (e) {
    console.error("[reconciliations] update failed", e);
  }
};

const syncDelete = async (dbId: string) => {
  try {
    const { error } = await supabase.from("reconciliations" as never).delete().eq("id", dbId);
    if (error) throw error;
  } catch (e) {
    console.error("[reconciliations] delete failed", e);
  }
};

// Write an audit_events row for compliance-visible reconciliation activity.
const syncAudit = async (
  orgId: string,
  action: string,
  target: string,
  details: Record<string, unknown>,
) => {
  try {
    const { error } = await supabase.functions.invoke("audit-events", {
      method: "POST",
      body: {
      action,
      target,
        details,
      },
    });
    if (error) throw error;
  } catch (e) {
    console.error("[reconciliations] audit failed", e);
  }
};

// Compute the diff between old and new reconciliation, for audit details.
const diffPatch = (
  before: StoredRecon | undefined,
  patch: Partial<ReconciliationSummary>,
): Record<string, { from: unknown; to: unknown }> => {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  if (!before) return changes;
  for (const [key, to] of Object.entries(patch)) {
    const from = (before as unknown as Record<string, unknown>)[key];
    if (from !== to) changes[key] = { from, to };
  }
  return changes;
};

export const useReconciliations = create<ReconState>()(
  persist(
    (set, get) => ({
      items: seed as StoredRecon[],
      selectedId: null,
      detailFullWidth: false,
      orgContext: { orgId: null, isDemo: true, isSuperAdmin: false },
      hydrated: false,
      select: (id) => set({ selectedId: id }),
      setDetailFullWidth: (v) => set({ detailFullWidth: v }),
      setOrgContext: (ctx) => {
        const prev = get().orgContext;
        if (prev.orgId === ctx.orgId && prev.isDemo === ctx.isDemo && prev.isSuperAdmin === ctx.isSuperAdmin) return;
        set({ orgContext: ctx, hydrated: false });
      },
      hydrate: async () => {
        const { orgId, isDemo, isSuperAdmin } = get().orgContext;
        if (!orgId) {
          // No org → show demo seed for demo users, empty list otherwise.
          set({ items: isDemo ? (seed as StoredRecon[]) : [], hydrated: true });
          return;
        }
        try {
          // Always scope to the active organization. Super admins can switch
          // orgs from the top bar; mixing reconciliations across orgs here
          // leaks rows into the manager / dashboard / playback.
          const { data, error } = await supabase
            .from("reconciliations" as never)
            .select("*")
            .eq("organization_id", orgId)
            .order("created_at", { ascending: false });
          if (error) throw error;
          const rows = (data as unknown as DbRow[] | null) ?? [];
          const dbItems = rows.map(fromDb);
          // Demo users keep the demo seed visible alongside their own real rows;
          // real users see only their org's persisted reconciliations.
          set({ items: isDemo ? [...dbItems, ...(seed as StoredRecon[])] : dbItems, hydrated: true });
        } catch (e) {
          console.error("[reconciliations] hydrate failed", e);
          set({ hydrated: true });
        }
      },
      update: (id, patch) => {
        const target = get().items.find((r) => r.id === id);
        // Freeze guard: once a recon is closed/complete, block all field edits
        // unless the caller is explicitly reopening it via a status patch.
        if (target?.status === "complete" && patch.status === undefined) {
          if (typeof window !== "undefined") {
            void import("sonner").then(({ toast }) =>
              toast.error("Period closed", { description: "Reopen the reconciliation to edit." }),
            );
          }
          return;
        }
        // If SLA hours changed and the caller didn't supply a new hoursToSla,
        // reset hoursToSla to the new SLA so the badge reflects the change.
        const effectivePatch: Partial<ReconciliationSummary> = { ...patch };
        if (
          patch.slaHours !== undefined &&
          target &&
          patch.slaHours !== target.slaHours &&
          patch.hoursToSla === undefined
        ) {
          effectivePatch.hoursToSla = patch.slaHours;
        }
        // If the period changed, regenerate the display_id so its YYMM prefix
        // matches the new period (e.g. REC-2606-001 → REC-2605-001 for May).
        let renamedTo: string | null = null;
        if (
          patch.period !== undefined &&
          target &&
          patch.period !== target.period
        ) {
          const others = get().items.filter((r) => r.id !== id);
          const newId = nextDisplayId(others, patch.period);
          if (newId !== id) {
            renamedTo = newId;
            (effectivePatch as Partial<StoredRecon>).id = newId as never;
          }
        }
        const changes = diffPatch(target, effectivePatch);
        set({
          items: get().items.map((r) =>
            r.id === id ? { ...r, ...effectivePatch, ...(renamedTo ? { id: renamedTo } : {}) } : r,
          ),
          selectedId: renamedTo && get().selectedId === id ? renamedTo : get().selectedId,
        });
        const { orgId, isDemo } = get().orgContext;
        if (target?.dbId && !isDemo) {
          const dbPatch: Partial<StoredRecon> = { ...(effectivePatch as Partial<StoredRecon>) };
          // dbId stays the same; only display_id is renamed via the `id` field.
          void syncUpdate(target.dbId, dbPatch);
          if (orgId && Object.keys(changes).length > 0) {
            void syncAudit(orgId, "reconciliation.updated", renamedTo ?? id, { changes });
          }
        }
      },
      create: (input) => {
        const { orgId, isDemo } = get().orgContext;
        const period = input.period || currentMonthPeriod();
        const nowIso = new Date().toISOString();
        const item: StoredRecon = {
          id: nextDisplayId(get().items, period),
          name: input.name.trim(),
          entity: input.entity as EntityCode,
          type: input.type,
          period,
          status: "not_started",
          owner: input.owner,
          exceptions: 0,
          matched: 0,
          total: 0,
          value: 0,
          currency: input.currency,
          lastRun: "—",
          lastRunAt: undefined,
          createdAt: nowIso,
          slaHours: input.slaHours ?? 36,
          hoursToSla: input.slaHours ?? 36,
          ...(input.approvalHierarchy ? { approvalHierarchy: input.approvalHierarchy } : {}),
          ...(input.parentEntity ? { parentEntity: input.parentEntity } : {}),
          ...(input.taxId ? { taxId: input.taxId } : {}),
          ...(orgId ? { organizationId: orgId } : {}),
        };
        set({ items: [item, ...get().items] });
        if (orgId && !isDemo) {
          void syncInsert(item, orgId, (dbId) => {
            set({
              items: get().items.map((r) => (r.id === item.id ? { ...r, dbId } : r)),
            });
          });
          void syncAudit(orgId, "reconciliation.created", item.id, {
            name: item.name,
            entity: item.entity,
            type: item.type,
            period: item.period,
            owner: item.owner,
            currency: item.currency,
          });
        }
        return item;
      },
      rename: (id, name) => {
        const trimmed = name.trim();
        const target = get().items.find((r) => r.id === id);
        if (target?.status === "complete") {
          void import("sonner").then(({ toast }) =>
            toast.error("Period closed", { description: "Reopen the reconciliation to rename." }),
          );
          return;
        }
        if (target && target.name === trimmed) return;
        set({ items: get().items.map((r) => (r.id === id ? { ...r, name: trimmed } : r)) });
        const { orgId, isDemo } = get().orgContext;
        if (target?.dbId && !isDemo) {
          void syncUpdate(target.dbId, { name: trimmed });
          if (orgId) {
            void syncAudit(orgId, "reconciliation.renamed", id, {
              from: target.name,
              to: trimmed,
            });
          }
        }
      },
      remove: (id) => {
        const target = get().items.find((r) => r.id === id);
        if (target?.status === "complete") {
          void import("sonner").then(({ toast }) =>
            toast.error("Period closed", { description: "Closed reconciliations cannot be deleted." }),
          );
          return;
        }
        set({
          items: get().items.filter((r) => r.id !== id),
          selectedId: get().selectedId === id ? null : get().selectedId,
        });
        const { orgId, isDemo } = get().orgContext;
        if (target?.dbId && !isDemo) {
          void syncDelete(target.dbId);
          if (orgId) {
            void syncAudit(orgId, "reconciliation.deleted", id, {
              name: target.name,
              entity: target.entity,
              period: target.period,
            });
          }
        }
      },
      applyRunResult: (id, result) => {
        const before = get().items.find((r) => r.id === id);
        if (before?.status === "complete") {
          void import("sonner").then(({ toast }) =>
            toast.error("Period closed", { description: "Reopen the reconciliation before running matches." }),
          );
          return;
        }
        const next = get().items.map((r) => {
          if (r.id !== id) return r;
          const matched = result.matched;
          const total = result.total;
          // Never silently downgrade a recon that has already entered review,
          // blocked or complete state (e.g. user rejected the only accepted
          // match — keep it parked in review instead of snapping back to
          // not_started).
          const sticky: ReconStatus[] = ["review", "blocked", "complete"];
          const derived: ReconStatus =
            matched === 0
              ? "not_started"
              : matched < total
              ? "in_progress"
              : "review";
          const status: ReconStatus =
            result.status ??
            (sticky.includes(r.status) ? r.status : derived);
          const nowIso = new Date().toISOString();
          return {
            ...r,
            matched,
            total,
            exceptions: result.exceptions ?? r.exceptions,
            value: result.value ?? r.value,
            status,
            lastRun: result.lastRun ?? nowIso,
            lastRunAt: nowIso,
            hoursToSla: r.slaHours,
          };
        });
        set({ items: next });
        const updated = next.find((r) => r.id === id);
        const { orgId, isDemo } = get().orgContext;
        if (updated?.dbId && !isDemo) {
          void syncUpdate(updated.dbId, {
            matched: updated.matched,
            total: updated.total,
            exceptions: updated.exceptions,
            value: updated.value,
            status: updated.status,
            lastRun: updated.lastRun,
          });
          if (orgId) {
            void syncAudit(orgId, "reconciliation.run", id, {
              matched: updated.matched,
              total: updated.total,
              exceptions: updated.exceptions,
              value: updated.value,
              status: updated.status,
              previous_status: before?.status,
            });
          }
        }
      },
      setStatus: (id, status) => {
        const target = get().items.find((r) => r.id === id);
        if (target && target.status === status) return;
        set({ items: get().items.map((r) => (r.id === id ? { ...r, status } : r)) });
        const { orgId, isDemo } = get().orgContext;
        if (target?.dbId && !isDemo) {
          void syncUpdate(target.dbId, { status });
          if (orgId) {
            void syncAudit(orgId, "reconciliation.status_changed", id, {
              from: target.status,
              to: status,
            });
          }
        }
      },
      closeAndRollover: (id) => {
        const cur = get().items.find((r) => r.id === id);
        if (!cur) return null;
        const { orgId, isDemo } = get().orgContext;
        const nowIso = new Date().toISOString();
        // mark current complete
        const closedItems = get().items.map((r) =>
          r.id === id ? { ...r, status: "complete" as ReconStatus, lastRun: nowIso, lastRunAt: nowIso } : r,
        );
        set({ items: closedItems });
        if (cur.dbId && !isDemo) {
          void syncUpdate(cur.dbId, { status: "complete", lastRun: nowIso });
          if (orgId) {
            void syncAudit(orgId, "reconciliation.closed", id, {
              from: cur.status,
              to: "complete",
              period: cur.period,
            });
          }
        }
        // create next-period clone, carrying open exceptions over
        const nextPer = nextPeriod(cur.period);
        // Suffix the new recon name with the new period ("— Mon YYYY").
        // Strip any prior " — Mon YYYY" suffix from the source name so
        // repeated rollovers don't stack suffixes (e.g. "X — Jun 2026 — Jul 2026").
        const baseName = cur.name.replace(/\s+[—-]\s+[A-Za-z]{3}\s+\d{4}\s*$/, "").trim();

        // Pre-compute carried-forward rows so the new recon's total/exceptions
        // reflect the unmatched inputs we are about to seed into the engine.
        const engine = useEngineStats.getState();
        const priorResults = engine.resultsByRecon[cur.id];
        const tag = { reconId: cur.id, period: cur.period };
        const carriedA = (priorResults?.unmatchedA ?? []).map((r) => ({ ...r, carriedFrom: tag }));
        const carriedB = (priorResults?.unmatchedB ?? []).map((r) => ({ ...r, carriedFrom: tag }));
        const carriedRowCount = carriedA.length + carriedB.length;
        const carriedExceptionCount = cur.exceptions ?? 0;

        const item: StoredRecon = {
          ...cur,
          id: nextDisplayId(get().items, nextPer),
          dbId: undefined,
          name: `${baseName} — ${nextPer}`,
          period: nextPer,
          status: "not_started" as ReconStatus,
          matched: 0,
          total: Math.max(carriedRowCount, carriedExceptionCount),
          exceptions: carriedExceptionCount,
          lastRun: "—",
          lastRunAt: undefined,
          createdAt: nowIso,
          hoursToSla: cur.slaHours,
        };
        set({ items: [item, ...get().items] });

        if (carriedRowCount > 0) {
          engine.setCarried(item.id, { a: carriedA, b: carriedB });
          engine.setResults(item.id, {
            matches: [],
            unmatchedA: carriedA,
            unmatchedB: carriedB,
            hasResults: true,
          });
          engine.set(item.id, {
            total: carriedRowCount,
            matched: 0,
            pendingReview: 0,
            exceptions: 0,
            hasResults: true,
          });
        }


        const excState = useExceptions.getState();
        const openPrior = excState.items.filter(
          (e) =>
            e.reconId === cur.id &&
            e.status !== "resolved" &&
            e.status !== "disputed",
        );
        let seq = 1;
        for (const exc of openPrior) {
          excState.upsertItem({
            ...exc,
            id: `${item.id}-CF-${String(seq++).padStart(3, "0")}`,
            reconId: item.id,
            reconName: item.name,
            status: "carried_forward",
            carriedFrom: { reconId: cur.id, period: cur.period },
          });
        }

        if (orgId && !isDemo) {
          void syncInsert(item, orgId, (dbId) => {
            set({ items: get().items.map((r) => (r.id === item.id ? { ...r, dbId } : r)) });
          });
          void syncAudit(orgId, "reconciliation.rolled_over", item.id, {
            from_id: cur.id,
            from_period: cur.period,
            to_period: item.period,
            carried_exceptions: openPrior.length,
            carried_unmatched_a: carriedA.length,
            carried_unmatched_b: carriedB.length,
          });
        }
        return item;
      },
      reset: () => set({ items: seed as StoredRecon[] }),
    }),
    { name: "reconiq-reconciliations" },
  ),
);
