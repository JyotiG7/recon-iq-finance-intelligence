import { create } from "zustand";
import { persist } from "zustand/middleware";
import { reconciliations as seed, currentPeriod } from "@/lib/mock/data";
import type { ReconciliationSummary, ReconType, EntityCode, ReconStatus } from "@/lib/types";
import { nextPeriod } from "./orgMetadata";

interface CreateInput {
  name: string;
  entity: EntityCode | string;
  type: ReconType;
  period?: string;
  owner: string;
  currency: string;
  slaHours?: number;
  approvalHierarchy?: "single" | "two_level" | "three_level";
  parentEntity?: string;
  taxId?: string;
}

interface RunResult {
  matched: number;
  total: number;
  exceptions?: number;
  status?: ReconStatus;
  lastRun?: string;
  value?: number;
}

interface ReconState {
  items: ReconciliationSummary[];
  selectedId: string | null;
  detailFullWidth: boolean;
  create: (input: CreateInput) => ReconciliationSummary;
  update: (id: string, patch: Partial<ReconciliationSummary>) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  select: (id: string | null) => void;
  setDetailFullWidth: (v: boolean) => void;
  applyRunResult: (id: string, result: RunResult) => void;
  setStatus: (id: string, status: ReconStatus) => void;
  closeAndRollover: (id: string) => ReconciliationSummary | null;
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
      detailFullWidth: false,
      select: (id) => set({ selectedId: id }),
      setDetailFullWidth: (v) => set({ detailFullWidth: v }),
      update: (id, patch) =>
        set({ items: get().items.map((r) => (r.id === id ? { ...r, ...patch } : r)) }),
      create: (input) => {
        const item: ReconciliationSummary = {
          id: nextId(get().items),
          name: input.name.trim(),
          entity: input.entity as EntityCode,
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
          // Extended metadata (typed loosely so existing summary type stays unchanged).
          ...(input.approvalHierarchy ? { approvalHierarchy: input.approvalHierarchy } : {}),
          ...(input.parentEntity ? { parentEntity: input.parentEntity } : {}),
          ...(input.taxId ? { taxId: input.taxId } : {}),
        } as ReconciliationSummary;
        set({ items: [item, ...get().items] });
        return item;
      },
      rename: (id, name) =>
        set({ items: get().items.map((r) => (r.id === id ? { ...r, name: name.trim() } : r)) }),
      remove: (id) =>
        set({
          items: get().items.filter((r) => r.id !== id),
          selectedId: get().selectedId === id ? null : get().selectedId,
        }),
      applyRunResult: (id, result) =>
        set({
          items: get().items.map((r) => {
            if (r.id !== id) return r;
            const matched = result.matched;
            const total = result.total;
            const status: ReconStatus =
              result.status ??
              (matched === 0
                ? "not_started"
                : matched < total
                ? "in_progress"
                : (r.exceptions ?? 0) > 0
                ? "review"
                : "review");
            return {
              ...r,
              matched,
              total,
              exceptions: result.exceptions ?? r.exceptions,
              value: result.value ?? r.value,
              status,
              lastRun: result.lastRun ?? "just now",
            };
          }),
        }),
      setStatus: (id, status) =>
        set({ items: get().items.map((r) => (r.id === id ? { ...r, status } : r)) }),
      closeAndRollover: (id) => {
        const cur = get().items.find((r) => r.id === id);
        if (!cur) return null;
        // mark current complete
        set({
          items: get().items.map((r) =>
            r.id === id ? { ...r, status: "complete" as ReconStatus, lastRun: "just now" } : r,
          ),
        });
        // create next-period clone, carrying open exceptions over
        const item: ReconciliationSummary = {
          ...cur,
          id: nextId(get().items),
          period: nextPeriod(cur.period),
          status: "not_started" as ReconStatus,
          matched: 0,
          total: cur.exceptions ?? 0,
          // open exceptions carry forward as the starting backlog
          exceptions: cur.exceptions ?? 0,
          lastRun: "—",
          hoursToSla: cur.slaHours,
        };
        set({ items: [item, ...get().items] });
        return item;
      },
      reset: () => set({ items: seed }),
    }),
    { name: "reconiq-reconciliations" },
  ),
);
