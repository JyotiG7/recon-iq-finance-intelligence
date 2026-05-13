import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { idbStorage } from "./persistStorage";
import {
  applyDecision,
  buildInsight,
  deriveSuggestedRules,
  type DecisionKind,
  type DecisionLogEntry,
  type LearningInsight,
  type SuggestedRule,
  type VendorPattern,
} from "@/lib/recon/learning";
import type { MatchRow } from "@/lib/types";

interface State {
  patterns: Record<string, VendorPattern>;
  log: DecisionLogEntry[];
  appliedRuleIds: string[];
  record: (m: MatchRow, kind: DecisionKind) => void;
  applyRule: (id: string) => void;
  clear: () => void;
}

export const useLearning = create<State>()(
  persist(
    (set, get) => ({
      patterns: {},
      log: [],
      appliedRuleIds: [],
      record: (m, kind) =>
        set((s) => {
          const next = applyDecision({ patterns: s.patterns, log: s.log }, m, kind);
          return { patterns: next.patterns, log: next.log };
        }),
      applyRule: (id) =>
        set((s) => ({
          appliedRuleIds: s.appliedRuleIds.includes(id) ? s.appliedRuleIds : [...s.appliedRuleIds, id],
        })),
      clear: () => set({ patterns: {}, log: [], appliedRuleIds: [] }),
    }),
    { name: "recon-learning", storage: createJSONStorage(() => idbStorage) },
  ),
);

export function useInsightFor(m: MatchRow): LearningInsight {
  const patterns = useLearning((s) => s.patterns);
  const log = useLearning((s) => s.log);
  return buildInsight(m, patterns, log);
}

export function useSuggestedRules(): SuggestedRule[] {
  const patterns = useLearning((s) => s.patterns);
  const log = useLearning((s) => s.log);
  return deriveSuggestedRules(patterns, log);
}
