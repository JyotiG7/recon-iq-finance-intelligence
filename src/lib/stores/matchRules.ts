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

interface State {
  rules: MatchRule[];
  add: (r: Omit<MatchRule, "id" | "createdAt" | "updatedAt" | "hits">) => void;
  update: (id: string, patch: Partial<MatchRule>) => void;
  remove: (id: string) => void;
  toggle: (id: string) => void;
  reorder: (id: string, dir: "up" | "down") => void;
  resetDefaults: () => void;
}

export const useMatchRules = create<State>()(
  persist(
    (set) => ({
      rules: seed,
      add: (r) =>
        set((s) => ({
          rules: [
            ...s.rules,
            {
              ...r,
              id: `rule-${Date.now().toString(36)}`,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              hits: 0,
            },
          ],
        })),
      update: (id, patch) =>
        set((s) => ({
          rules: s.rules.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r)),
        })),
      remove: (id) => set((s) => ({ rules: s.rules.filter((r) => r.id !== id) })),
      toggle: (id) =>
        set((s) => ({
          rules: s.rules.map((r) =>
            r.id === id ? { ...r, enabled: !r.enabled, updatedAt: new Date().toISOString() } : r,
          ),
        })),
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
    }),
    { name: "match-rules", storage: createJSONStorage(() => idbStorage) },
  ),
);
