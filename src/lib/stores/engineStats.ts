import { create } from "zustand";

/**
 * Lightweight in-memory store of live AI-engine summary stats per
 * reconciliation. Used so embedded views (e.g. the Workspace KPI bar) can
 * reflect the engine's current matched / pending review / exception counts
 * without waiting for them to be persisted to the reconciliation record.
 */
export interface EngineStats {
  total: number;
  matched: number;
  pendingReview: number;
  exceptions: number;
  hasResults: boolean;
}

interface EngineStatsState {
  byRecon: Record<string, EngineStats>;
  set: (reconId: string, stats: EngineStats) => void;
  clear: (reconId: string) => void;
}

export const useEngineStats = create<EngineStatsState>((set) => ({
  byRecon: {},
  set: (reconId, stats) =>
    set((s) => ({ byRecon: { ...s.byRecon, [reconId]: stats } })),
  clear: (reconId) =>
    set((s) => {
      const next = { ...s.byRecon };
      delete next[reconId];
      return { byRecon: next };
    }),
}));
