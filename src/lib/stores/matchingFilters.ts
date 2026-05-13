import { create } from "zustand";

export type ConfidenceFilter = "all" | "auto" | "review" | "manual";

interface State {
  confidence: ConfidenceFilter;
  minAmount: number | null;
  maxAmount: number | null;
  vendor: string;
  setConfidence: (v: ConfidenceFilter) => void;
  setMin: (v: number | null) => void;
  setMax: (v: number | null) => void;
  setVendor: (v: string) => void;
  reset: () => void;
}

export const useMatchingFilters = create<State>((set) => ({
  confidence: "all",
  minAmount: null,
  maxAmount: null,
  vendor: "",
  setConfidence: (confidence) => set({ confidence }),
  setMin: (minAmount) => set({ minAmount }),
  setMax: (maxAmount) => set({ maxAmount }),
  setVendor: (vendor) => set({ vendor }),
  reset: () => set({ confidence: "all", minAmount: null, maxAmount: null, vendor: "" }),
}));
