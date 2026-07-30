import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { idbStorage } from "./persistStorage";
import type { MatchRow } from "@/lib/types";
import type { ParsedTxn } from "@/lib/recon/types";
import { queueResultsSave, queueResultsDelete, type CloudResults } from "@/lib/recon/persistence";
import { useReconciliations } from "./reconciliations";

/** Active organization id, or null when signed out / not resolved yet. */
const activeOrgId = (): string | null => useReconciliations.getState?.()?.orgContext?.orgId ?? null;

/**
 * Lightweight in-memory store of live AI-engine summary stats per
 * reconciliation. Used so embedded views (e.g. the Workspace KPI bar) can
 * reflect the engine's current matched / pending review / exception counts
 * without waiting for them to be persisted to the reconciliation record.
 *
 * Also persists the engine's match/unmatched output per reconId so navigating
 * away from the Matching Dashboard (or hard-refreshing) doesn't wipe the run
 * results. Backed by IndexedDB via idbStorage; we cap each recon's rows to
 * keep storage size bounded.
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

export interface CarriedForward {
  a: ParsedTxn[];
  b: ParsedTxn[];
}

interface EngineStatsState {
  byRecon: Record<string, EngineStats>;
  resultsByRecon: Record<string, EngineResults>;
  carriedByRecon: Record<string, CarriedForward>;
  set: (reconId: string, stats: EngineStats) => void;
  clear: (reconId: string) => void;
  setResults: (reconId: string, results: EngineResults) => void;
  clearResults: (reconId: string) => void;
  setCarried: (reconId: string, carried: CarriedForward) => void;
  clearCarried: (reconId: string) => void;
  /** Apply cloud-loaded state without echoing a write back. */
  applyCloud: (reconId: string, payload: { stats?: EngineStats | null; results?: EngineResults; carried?: CarriedForward | null }) => void;
}

// Cap each persisted recon's result rows to avoid blowing up localStorage /
// IndexedDB on very large reconciliations. The full in-memory copy still
// holds the complete set; persistence is best-effort.
const ROW_CAP = 2000;
const capResults = (r: EngineResults): EngineResults => ({
  matches: r.matches.slice(0, ROW_CAP),
  unmatchedA: r.unmatchedA.slice(0, ROW_CAP),
  unmatchedB: r.unmatchedB.slice(0, ROW_CAP),
  hasResults: r.hasResults,
});
const capCarried = (c: CarriedForward): CarriedForward => ({
  a: c.a.slice(0, ROW_CAP),
  b: c.b.slice(0, ROW_CAP),
});

export const useEngineStats = create<EngineStatsState>()(
  persist(
    (set, get) => {
      /** Mirror the current cloud-relevant slice of a recon to Lovable Cloud. */
      const sync = (reconId: string) => {
        const org = activeOrgId();
        if (!org || !reconId) return;
        const s = get();
        const r = s.resultsByRecon[reconId];
        const carried = s.carriedByRecon[reconId] ?? null;
        const stats = s.byRecon[reconId] ?? null;
        if (!r && !carried && !stats) {
          queueResultsDelete(org, reconId);
          return;
        }
        if (!r && !carried) {
          return;
        }
        const payload: CloudResults = {
          matches: r?.matches ?? [],
          unmatchedA: r?.unmatchedA ?? [],
          unmatchedB: r?.unmatchedB ?? [],
          carried,
          stats,
          hasResults: !!r?.hasResults,
        };
        queueResultsSave(org, reconId, payload);
      };

      return {
        byRecon: {},
        resultsByRecon: {},
        carriedByRecon: {},
        set: (reconId, stats) => {
          set((s) => ({ byRecon: { ...s.byRecon, [reconId]: stats } }));
          sync(reconId);
        },
        clear: (reconId) => {
          set((s) => {
            const next = { ...s.byRecon };
            delete next[reconId];
            return { byRecon: next };
          });
          sync(reconId);
        },
        setResults: (reconId, results) => {
          set((s) => ({ resultsByRecon: { ...s.resultsByRecon, [reconId]: results } }));
          sync(reconId);
        },
        clearResults: (reconId) => {
          set((s) => {
            const next = { ...s.resultsByRecon };
            delete next[reconId];
            return { resultsByRecon: next };
          });
          sync(reconId);
        },
        setCarried: (reconId, carried) => {
          set((s) => ({ carriedByRecon: { ...s.carriedByRecon, [reconId]: carried } }));
          sync(reconId);
        },
        clearCarried: (reconId) => {
          set((s) => {
            const next = { ...s.carriedByRecon };
            delete next[reconId];
            return { carriedByRecon: next };
          });
          sync(reconId);
        },
        applyCloud: (reconId, payload) =>
          set((s) => ({
            byRecon: payload.stats ? { ...s.byRecon, [reconId]: payload.stats } : s.byRecon,
            resultsByRecon: payload.results
              ? { ...s.resultsByRecon, [reconId]: payload.results }
              : s.resultsByRecon,
            carriedByRecon: payload.carried
              ? { ...s.carriedByRecon, [reconId]: payload.carried }
              : s.carriedByRecon,
          })),
      };
    },

    {
      name: "engine-stats-v1",
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => ({
        byRecon: s.byRecon,
        resultsByRecon: Object.fromEntries(
          Object.entries(s.resultsByRecon).map(([k, v]) => [k, capResults(v)]),
        ),
        carriedByRecon: Object.fromEntries(
          Object.entries(s.carriedByRecon).map(([k, v]) => [k, capCarried(v)]),
        ),
      }),
    },
  ),
);
