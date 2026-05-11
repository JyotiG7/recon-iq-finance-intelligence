import { create } from "zustand";
import type { Dataset } from "@/lib/recon/types";

interface UploadState {
  sourceA?: Dataset;
  sourceB?: Dataset;
  setSource: (side: "A" | "B", ds: Dataset) => void;
  clearSource: (side: "A" | "B") => void;
  clearAll: () => void;
}

export const useUploadStore = create<UploadState>((set) => ({
  sourceA: undefined,
  sourceB: undefined,
  setSource: (side, ds) => set((s) => (side === "A" ? { ...s, sourceA: ds } : { ...s, sourceB: ds })),
  clearSource: (side) => set((s) => (side === "A" ? { ...s, sourceA: undefined } : { ...s, sourceB: undefined })),
  clearAll: () => set({ sourceA: undefined, sourceB: undefined }),
}));
