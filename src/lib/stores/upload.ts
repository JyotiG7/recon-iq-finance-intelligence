import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Dataset } from "@/lib/recon/types";
import { idbStorage } from "./persistStorage";
import { useReconciliations } from "./reconciliations";
import { queueDatasetDelete, queueDatasetSave } from "@/lib/recon/persistence";

/** Active organization id, or null when signed out / not resolved yet. */
const activeOrgId = (): string | null => useReconciliations.getState?.()?.orgContext?.orgId ?? null;

interface ReconSlot {
  sourceA?: Dataset;
  sourceB?: Dataset;
  sourceAStagedAt?: number;
  sourceBStagedAt?: number;
}

interface UploadState {
  byRecon: Record<string, ReconSlot>;
  // Legacy global slots (kept transiently for one-time migration).
  sourceA?: Dataset;
  sourceB?: Dataset;
  sourceAStagedAt?: number;
  sourceBStagedAt?: number;
  hydrated: boolean;
  setSource: (reconId: string, side: "A" | "B", ds: Dataset) => void;
  clearSource: (reconId: string, side: "A" | "B") => void;
  clearRecon: (reconId: string) => void;
  applyCloudSlot: (reconId: string, slot: ReconSlot) => void;
  clearAll: () => void;
  getSlot: (reconId: string | null | undefined) => ReconSlot;
}

const EMPTY: ReconSlot = {};

export const useUploadStore = create<UploadState>()(
  persist(
    (set, get) => ({
      byRecon: {},
      hydrated: false,
      setSource: (reconId, side, ds) => {
        set((s) => {
          if (!reconId) return s;
          const prev = s.byRecon[reconId] ?? {};
          const next: ReconSlot = side === "A"
            ? { ...prev, sourceA: { ...ds, side: "A" }, sourceAStagedAt: Date.now() }
            : { ...prev, sourceB: { ...ds, side: "B" }, sourceBStagedAt: Date.now() };
          return { ...s, byRecon: { ...s.byRecon, [reconId]: next } };
        });
        const org = activeOrgId();
        if (org && reconId) queueDatasetSave(org, reconId, side, { ...ds, side });
      },
      clearSource: (reconId, side) => {
        set((s) => {
          const prev = s.byRecon[reconId];
          if (!prev) return s;
          const next: ReconSlot = side === "A"
            ? { ...prev, sourceA: undefined, sourceAStagedAt: undefined }
            : { ...prev, sourceB: undefined, sourceBStagedAt: undefined };
          return { ...s, byRecon: { ...s.byRecon, [reconId]: next } };
        });
        const org = activeOrgId();
        if (org && reconId) queueDatasetDelete(org, reconId, side);
      },
      clearRecon: (reconId) => {
        set((s) => {
          const { [reconId]: _gone, ...rest } = s.byRecon;
          return { ...s, byRecon: rest };
        });
        const org = activeOrgId();
        if (org && reconId) queueDatasetDelete(org, reconId);
      },
      /** Apply datasets loaded from the cloud without echoing a write back. */
      applyCloudSlot: (reconId, slot) =>
        set((s) => {
          if (!reconId) return s;
          const prev = s.byRecon[reconId] ?? {};
          return { ...s, byRecon: { ...s.byRecon, [reconId]: { ...prev, ...slot } } };
        }),
      clearAll: () => set({ byRecon: {} }),

      getSlot: (reconId) => (reconId ? get().byRecon[reconId] ?? EMPTY : EMPTY),
    }),
    {
      name: "reconiq.upload.v2",
      version: 2,
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => ({ byRecon: s.byRecon }),
      migrate: (persisted: unknown, version) => {
        // From v1 (single global slots) → v2 (per-recon map).
        if (version < 2 && persisted && typeof persisted === "object") {
          const p = persisted as Partial<UploadState>;
          const selectedId =
            (useReconciliations.getState?.()?.selectedId) ?? null;
          const byRecon: Record<string, ReconSlot> = {};
          if (selectedId && (p.sourceA || p.sourceB)) {
            byRecon[selectedId] = {
              sourceA: p.sourceA,
              sourceB: p.sourceB,
              sourceAStagedAt: p.sourceAStagedAt,
              sourceBStagedAt: p.sourceBStagedAt,
            };
          }
          return { byRecon };
        }
        return persisted as UploadState;
      },
      onRehydrateStorage: () => (state) => {
        if (state) state.hydrated = true;
      },
    },
  ),
);

/** Convenience: returns slot for the currently selected reconciliation, or empty. */
export function useActiveUploadSlot(reconId: string | null | undefined): ReconSlot {
  return useUploadStore((s) => (reconId ? s.byRecon[reconId] ?? EMPTY : EMPTY));
}
