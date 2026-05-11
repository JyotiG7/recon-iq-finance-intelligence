import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Dataset } from "@/lib/recon/types";
import { idbStorage } from "./persistStorage";

interface UploadState {
  sourceA?: Dataset;
  sourceB?: Dataset;
  sourceAStagedAt?: number;
  sourceBStagedAt?: number;
  hydrated: boolean;
  setSource: (side: "A" | "B", ds: Dataset) => void;
  clearSource: (side: "A" | "B") => void;
  clearAll: () => void;
}

export const useUploadStore = create<UploadState>()(
  persist(
    (set) => ({
      sourceA: undefined,
      sourceB: undefined,
      sourceAStagedAt: undefined,
      sourceBStagedAt: undefined,
      hydrated: false,
      setSource: (side, ds) =>
        set((s) => side === "A"
          ? { ...s, sourceA: ds, sourceAStagedAt: Date.now() }
          : { ...s, sourceB: ds, sourceBStagedAt: Date.now() }),
      clearSource: (side) =>
        set((s) => side === "A"
          ? { ...s, sourceA: undefined, sourceAStagedAt: undefined }
          : { ...s, sourceB: undefined, sourceBStagedAt: undefined }),
      clearAll: () => set({ sourceA: undefined, sourceB: undefined, sourceAStagedAt: undefined, sourceBStagedAt: undefined }),
    }),
    {
      name: "reconiq.upload.v1",
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => ({
        sourceA: s.sourceA,
        sourceB: s.sourceB,
        sourceAStagedAt: s.sourceAStagedAt,
        sourceBStagedAt: s.sourceBStagedAt,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) state.hydrated = true;
      },
    },
  ),
);
