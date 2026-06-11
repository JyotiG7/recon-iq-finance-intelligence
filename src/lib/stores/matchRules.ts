import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { idbStorage } from "./persistStorage";
import { supabase } from "@/integrations/supabase/client";
import type { EntityCode } from "@/lib/types";


export type RuleType = "exact" | "transformation" | "tolerance" | "aggregation" | "net_amount" | "dr_vs_cr";
export type RuleScope = "global" | "vendor" | "account";
export type RulePriority = "high" | "medium" | "low";

export interface RuleConditions {
  referenceLogic?: string;
  amountTolerance?: number;
  dateWindowDays?: number;
  entities?: EntityCode[];
  /** Net Amount rule: AI auto-creates a net amount column from Dr/Cr. */
  netAmount?: boolean;
  /** Dr vs Cr rule: +ve net Source A matches −ve net Source B (and vice-versa). */
  drVsCr?: boolean;
}

export interface MatchRule {
  id: string;
  name: string;
  description?: string;
  type: RuleType;
  scope: RuleScope;
  scopeTarget?: string; // vendor name or account code when scope != global
  priority: RulePriority;
  enabled: boolean;
  conditions: RuleConditions;
  source: "manual" | "ai_suggested" | "learned";
  createdAt: string;
  updatedAt: string;
  hits?: number;
}

const seed: MatchRule[] = [
  {
    id: "rule-001",
    name: "Exact reference + amount (AR Distributors)",
    description: "Strict invoice match for distributor AR; high confidence path.",
    type: "exact",
    scope: "global",
    priority: "high",
    enabled: true,
    conditions: { referenceLogic: "INV-####", amountTolerance: 0, dateWindowDays: 3 },
    source: "manual",
    createdAt: "2026-04-12T09:00:00Z",
    updatedAt: "2026-04-12T09:00:00Z",
    hits: 1842,
  },
  {
    id: "rule-002",
    name: "Strip vendor prefix — Stripe payouts",
    description: "Normalize 'STRP-' / 'po_' prefixes before matching.",
    type: "transformation",
    scope: "vendor",
    scopeTarget: "Stripe",
    priority: "high",
    enabled: true,
    conditions: { referenceLogic: "strip_prefix:STRP-, po_; uppercase", amountTolerance: 0.5, dateWindowDays: 5 },
    source: "learned",
    createdAt: "2026-05-02T11:30:00Z",
    updatedAt: "2026-05-08T14:22:00Z",
    hits: 612,
  },
  {
    id: "rule-003",
    name: "FX rounding tolerance ($25)",
    description: "Permit small variances on revalued intercompany lines.",
    type: "tolerance",
    scope: "global",
    priority: "medium",
    enabled: true,
    conditions: { amountTolerance: 25, dateWindowDays: 7 },
    source: "manual",
    createdAt: "2026-03-21T10:00:00Z",
    updatedAt: "2026-03-21T10:00:00Z",
    hits: 287,
  },
  {
    id: "rule-004",
    name: "Aggregate weekly settlement → single deposit",
    description: "Group provider settlements into a single bank deposit.",
    type: "aggregation",
    scope: "vendor",
    scopeTarget: "Adyen",
    priority: "medium",
    enabled: false,
    conditions: { dateWindowDays: 7, amountTolerance: 1 },
    source: "ai_suggested",
    createdAt: "2026-05-10T08:15:00Z",
    updatedAt: "2026-05-10T08:15:00Z",
    hits: 0,
  },
];

/** IDs of rules pre-seeded for demo accounts. Real orgs should not see these. */
export const SEEDED_RULE_IDS = new Set(seed.map((r) => r.id));

interface OrgContext {
  orgId: string | null;
  isDemo: boolean;
  actorLabel?: string | null;
}

interface State {
  rules: MatchRule[];
  orgContext: OrgContext;
  setOrgContext: (ctx: OrgContext) => void;
  add: (r: Omit<MatchRule, "id" | "createdAt" | "updatedAt" | "hits">) => void;
  update: (id: string, patch: Partial<MatchRule>) => void;
  remove: (id: string) => void;
  toggle: (id: string) => void;
  reorder: (id: string, dir: "up" | "down") => void;
  resetDefaults: () => void;
  bumpHits: (hits: Record<string, number>) => void;
}

// Fire-and-forget audit insert for rule activity. Skipped for demo accounts
// (so seeded Acme org doesn't get polluted) and when no org is active.
async function auditRule(
  ctx: OrgContext,
  action: string,
  target: string,
  details: Record<string, unknown>,
) {
  if (!ctx.orgId || ctx.isDemo) return;
  try {
    await supabase.functions.invoke("audit-events", {
      method: "POST",
      body: {
      action,
      target,
        details,
      },
    });
  } catch (e) {
    console.error("[matchRules] audit failed", e);
  }
}

export const useMatchRules = create<State>()(
  persist(
    (set, get) => ({
      rules: seed,
      orgContext: { orgId: null, isDemo: true, actorLabel: null },
      setOrgContext: (ctx) => set({ orgContext: ctx }),
      add: (r) => {
        const id = `rule-${Date.now().toString(36)}`;
        set((s) => ({
          rules: [
            ...s.rules,
            {
              ...r,
              id,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              hits: 0,
            },
          ],
        }));
        void auditRule(get().orgContext, "rule.created", id, {
          name: r.name,
          type: r.type,
          scope: r.scope,
          priority: r.priority,
          enabled: r.enabled,
        });
      },
      update: (id, patch) => {
        const before = get().rules.find((x) => x.id === id);
        set((s) => ({
          rules: s.rules.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r)),
        }));
        if (!before) return;
        const changes: Record<string, { from: unknown; to: unknown }> = {};
        for (const [k, to] of Object.entries(patch)) {
          const from = (before as unknown as Record<string, unknown>)[k];
          if (JSON.stringify(from) !== JSON.stringify(to)) changes[k] = { from, to };
        }
        if (Object.keys(changes).length === 0) return;
        void auditRule(get().orgContext, "rule.updated", id, { name: before.name, changes });
      },
      remove: (id) => {
        const before = get().rules.find((x) => x.id === id);
        set((s) => ({ rules: s.rules.filter((r) => r.id !== id) }));
        if (before) {
          void auditRule(get().orgContext, "rule.deleted", id, { name: before.name, type: before.type });
        }
      },
      toggle: (id) => {
        const before = get().rules.find((x) => x.id === id);
        set((s) => ({
          rules: s.rules.map((r) =>
            r.id === id ? { ...r, enabled: !r.enabled, updatedAt: new Date().toISOString() } : r,
          ),
        }));
        if (before) {
          void auditRule(get().orgContext, "rule.toggled", id, {
            name: before.name,
            enabled: { from: before.enabled, to: !before.enabled },
          });
        }
      },
      reorder: (id, dir) =>
        set((s) => {
          const order: RulePriority[] = ["high", "medium", "low"];
          const r = s.rules.find((x) => x.id === id);
          if (!r) return s;
          const idx = order.indexOf(r.priority);
          const next = dir === "up" ? Math.max(0, idx - 1) : Math.min(order.length - 1, idx + 1);
          return {
            rules: s.rules.map((x) =>
              x.id === id ? { ...x, priority: order[next], updatedAt: new Date().toISOString() } : x,
            ),
          };
        }),
      resetDefaults: () => set({ rules: seed }),
      bumpHits: (hits) =>
        set((s) => ({
          rules: s.rules.map((r) =>
            hits[r.id]
              ? { ...r, hits: (r.hits ?? 0) + hits[r.id], updatedAt: new Date().toISOString() }
              : r,
          ),
        })),
    }),
    {
      name: "match-rules",
      storage: createJSONStorage(() => idbStorage),
      // Don't persist transient org context across sessions.
      partialize: (s) => ({ rules: s.rules }) as unknown as State,
    },
  ),
);

