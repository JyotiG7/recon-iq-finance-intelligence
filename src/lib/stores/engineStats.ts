import { create } from "zustand";
import type { MatchRow } from "@/lib/types";
import type { ParsedTxn } from "@/lib/recon/types";

/**
 * Lightweight in-memory store of live AI-engine summary stats per
 * reconciliation. Used so embedded views (e.g. the Workspace KPI bar) can
 * reflect the engine's current matched / pending review / exception counts
 * without waiting for them to be persisted to the reconciliation record.
 *
 * Also persists the engine's match/unmatched output per reconId so navigating
 * away from the Matching Dashboard and back doesn't wipe the run results.
 */
export interface EngineStats {
  total: number;
  matched: number;
  pendingReview: number;
  exceptions: number;
  hasResults: boolean;
}

export interface EngineResults {
  matches: MatchRow[];
  unmatchedA: ParsedTxn[];
  unmatchedB: ParsedTxn[];
  hasResults: boolean;
}

interface EngineStatsState {
  byRecon: Record<string, EngineStats>;
  resultsByRecon: Record<string, EngineResults>;
  set: (reconId: string, stats: EngineStats) => void;
  clear: (reconId: string) => void;
  setResults: (reconId: string, results: EngineResults) => void;
  clearResults: (reconId: string) => void;
}

export const useEngineStats = create<EngineStatsState>((set) => ({
  byRecon: {},
  resultsByRecon: {},
  set: (reconId, stats) =>
    set((s) => ({ byRecon: { ...s.byRecon, [reconId]: stats } })),
  clear: (reconId) =>
    set((s) => {
      const next = { ...s.byRecon };
      delete next[reconId];
      return { byRecon: next };
    }),
  setResults: (reconId, results) =>
    set((s) => ({ resultsByRecon: { ...s.resultsByRecon, [reconId]: results } })),
  clearResults: (reconId) =>
    set((s) => {
      const next = { ...s.resultsByRecon };
      delete next[reconId];
      return { resultsByRecon: next };
    }),
}));
