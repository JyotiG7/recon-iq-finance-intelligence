import { create } from "zustand";
import { persist } from "zustand/middleware";
import { reconciliations as seed, currentPeriod } from "@/lib/mock/data";
import type { ReconciliationSummary, ReconType, EntityCode } from "@/lib/types";

interface CreateInput {
  name: string;
  entity: EntityCode;
  type: ReconType;
  period?: string;
  owner: string;
  currency: string;
  slaHours?: number;
}

interface ReconState {
  items: ReconciliationSummary[];
  selectedId: string | null;
  create: (input: CreateInput) => ReconciliationSummary;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  select: (id: string | null) => void;
  reset: () => void;
}

const nextId = (items: ReconciliationSummary[]) => {
  const now = new Date();
  const yymm = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prefix = `REC-${yymm}-`;
  const max = items
    .map((r) => r.id)
    .filter((id) => id.startsWith(prefix))
    .map((id) => parseInt(id.slice(prefix.length), 10))
    .filter((n) => !Number.isNaN(n))
    .reduce((a, b) => Math.max(a, b), 0);
  const seq = String(max + 1).padStart(3, "0");
  return `${prefix}${seq}`;
};

export const useReconciliations = create<ReconState>()(
  persist(
    (set, get) => ({
      items: seed,
      selectedId: null,
      select: (id) => set({ selectedId: id }),
      create: (input) => {
        const item: ReconciliationSummary = {
          id: nextId(get().items),
          name: input.name.trim(),
          entity: input.entity,
          type: input.type,
          period: input.period || currentPeriod,
          status: "not_started",
          owner: input.owner,
          exceptions: 0,
          matched: 0,
          total: 0,
          value: 0,
          currency: input.currency,
          lastRun: "—",
          slaHours: input.slaHours ?? 36,
          hoursToSla: input.slaHours ?? 36,
        };
        set({ items: [item, ...get().items] });
        return item;
      },
      rename: (id, name) =>
        set({ items: get().items.map((r) => (r.id === id ? { ...r, name: name.trim() } : r)) }),
      remove: (id) => set({ items: get().items.filter((r) => r.id !== id), selectedId: get().selectedId === id ? null : get().selectedId }),
      reset: () => set({ items: seed }),
    }),
    { name: "reconiq-reconciliations" },
  ),
);
