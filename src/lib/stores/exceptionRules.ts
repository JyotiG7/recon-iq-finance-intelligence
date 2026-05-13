import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { idbStorage } from "./persistStorage";
import type { SuppressionRule } from "@/lib/exceptions/classify";

const defaultRules: SuppressionRule[] = [
  {
    id: "rule-bank-charges",
    name: "Bank charges < $50",
    enabled: true,
    field: "title",
    op: "contains",
    value: "bank charge",
    action: "suppress",
  },
  {
    id: "rule-fx-rounding",
    name: "FX rounding < $25",
    enabled: true,
    field: "rootCause",
    op: "equals",
    value: "fx_revaluation",
    action: "policy_accepted",
  },
];

interface State {
  policyTolerance: number;
  rules: SuppressionRule[];
  setTolerance: (n: number) => void;
  addRule: (r: SuppressionRule) => void;
  updateRule: (id: string, patch: Partial<SuppressionRule>) => void;
  removeRule: (id: string) => void;
  toggleRule: (id: string) => void;
  resetDefaults: () => void;
}

export const useExceptionRules = create<State>()(
  persist(
    (set) => ({
      policyTolerance: 50,
      rules: defaultRules,
      setTolerance: (n) => set({ policyTolerance: Math.max(0, n || 0) }),
      addRule: (r) => set((s) => ({ rules: [...s.rules, r] })),
      updateRule: (id, patch) =>
        set((s) => ({ rules: s.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) })),
      removeRule: (id) => set((s) => ({ rules: s.rules.filter((r) => r.id !== id) })),
      toggleRule: (id) =>
        set((s) => ({ rules: s.rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)) })),
      resetDefaults: () => set({ policyTolerance: 50, rules: defaultRules }),
    }),
    { name: "exception-rules", storage: createJSONStorage(() => idbStorage) },
  ),
);
