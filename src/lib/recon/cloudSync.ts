/**
 * Glue between the local (IndexedDB / memory) recon stores and Lovable Cloud.
 *
 * - `useCloudReconHydration` pulls a reconciliation's uploaded datasets and
 *   engine results back from the cloud when the browser cache is empty
 *   (new device, new browser, or storage evicted after a few days).
 * - `useExceptionCloudSync` hydrates the exceptions workspace once per org and
 *   mirrors subsequent changes back up.
 */
import { useEffect, useRef } from "react";
import { useUploadStore } from "@/lib/stores/upload";
import { useEngineStats } from "@/lib/stores/engineStats";
import { useExceptions, type RootCauseAnalysis } from "@/lib/stores/exceptions";
import { useReconciliations } from "@/lib/stores/reconciliations";
import type { ExceptionItem, AuditEvent } from "@/lib/types";
import type { ExceptionCategory } from "@/lib/exceptions/classify";
import {
  loadReconDataFromCloud,
  loadExceptionStateFromCloud,
  queueExceptionStateSave,
  queueDatasetSave,
  queueResultsSave,
} from "./persistence";

/** Hydrate one reconciliation's working data from the cloud (gap-fill only). */
export function useCloudReconHydration(reconId: string | null | undefined) {
  const orgId = useReconciliations((s) => s.orgContext?.orgId ?? null);
  const done = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!orgId || !reconId) return;
    const key = `${orgId}:${reconId}`;
    if (done.current.has(key)) return;
    done.current.add(key);

    let cancelled = false;
    void (async () => {
      try {
        const { datasets, results } = await loadReconDataFromCloud(orgId, reconId);
        if (cancelled) return;

        const slot = useUploadStore.getState().getSlot(reconId);
        const patch: Record<string, unknown> = {};
        if (!slot.sourceA && datasets.A) {
          patch.sourceA = datasets.A;
          patch.sourceAStagedAt = datasets.stagedAtA;
        }
        if (!slot.sourceB && datasets.B) {
          patch.sourceB = datasets.B;
          patch.sourceBStagedAt = datasets.stagedAtB;
        }
        if (Object.keys(patch).length) {
          useUploadStore.getState().applyCloudSlot(reconId, patch);
        }
        // Backfill: local-only data from before cloud persistence existed.
        if (slot.sourceA && !datasets.A) queueDatasetSave(orgId, reconId, "A", slot.sourceA);
        if (slot.sourceB && !datasets.B) queueDatasetSave(orgId, reconId, "B", slot.sourceB);

        const es = useEngineStats.getState();
        const localResults = es.resultsByRecon[reconId];
        const hasLocalResults = !!localResults?.hasResults;

        if (results) {
          es.applyCloud(reconId, {
            stats: es.byRecon[reconId] ? null : results.stats ?? null,
            results:
              !hasLocalResults && results.hasResults
                ? {
                    matches: results.matches,
                    unmatchedA: results.unmatchedA,
                    unmatchedB: results.unmatchedB,
                    hasResults: true,
                  }
                : undefined,
            carried: es.carriedByRecon[reconId] ? null : results.carried ?? null,
          });
        } else if (hasLocalResults || es.byRecon[reconId] || es.carriedByRecon[reconId]) {
          queueResultsSave(orgId, reconId, {
            matches: localResults?.matches ?? [],
            unmatchedA: localResults?.unmatchedA ?? [],
            unmatchedB: localResults?.unmatchedB ?? [],
            carried: es.carriedByRecon[reconId] ?? null,
            stats: es.byRecon[reconId] ?? null,
            hasResults: hasLocalResults,
          });
        }

      } catch (e) {
        console.error("[cloudSync] recon hydration failed", e);
        done.current.delete(key);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orgId, reconId]);
}

/** Hydrate + mirror the org's exceptions workspace. */
export function useExceptionCloudSync(isDemo: boolean) {
  const orgId = useReconciliations((s) => s.orgContext?.orgId ?? null);
  const loadedOrg = useRef<string | null>(null);

  useEffect(() => {
    if (!orgId || isDemo) return;
    let cancelled = false;

    void (async () => {
      try {
        const state = await loadExceptionStateFromCloud(orgId);
        if (cancelled) return;
        if (state && (state.items.length || state.audit.length)) {
          useExceptions.getState().applyCloud({
            items: state.items as ExceptionItem[],
            audit: state.audit as AuditEvent[],
            analyses: state.analyses as Record<string, RootCauseAnalysis>,
            manualCategoryOverrides: state.categoryOverrides as Record<string, ExceptionCategory>,
          });
        }
      } catch (e) {
        console.error("[cloudSync] exception hydration failed", e);
      } finally {
        if (!cancelled) loadedOrg.current = orgId;
      }
    })();

    const unsub = useExceptions.subscribe((s) => {
      // Only mirror once the initial cloud read for this org has settled, so we
      // never overwrite stored state with an empty local list.
      if (loadedOrg.current !== orgId) return;
      queueExceptionStateSave(orgId, {
        items: s.items,
        audit: s.audit.slice(0, 500),
        analyses: s.analyses,
        categoryOverrides: s.manualCategoryOverrides,
      });
    });

    return () => {
      cancelled = true;
      loadedOrg.current = null;
      unsub();
    };
  }, [orgId, isDemo]);
}
