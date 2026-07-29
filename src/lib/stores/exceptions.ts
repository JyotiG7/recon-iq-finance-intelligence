import { create } from "zustand";
import { exceptions as seedExc, auditEvents as seedAudit } from "../mock/data";
import type { ExceptionItem, ExceptionStatus, AuditEvent, Role } from "../types";
import type { ExceptionCategory } from "@/lib/exceptions/classify";

export interface RootCauseAnalysis {
  rootCause: string;
  reasoning: string;
  confidence: number;
  recommendedAction: string;
  financialImpact: string;
  evidence: { label: string; detail: string }[];
  severity: "low" | "medium" | "high" | "critical";
  generatedAt: string;
}

interface ExceptionState {
  items: ExceptionItem[];
  audit: AuditEvent[];
  analyses: Record<string, RootCauseAnalysis>;
  manualCategoryOverrides: Record<string, ExceptionCategory>;
  hydrated: boolean;
  hydrate: (isDemo: boolean) => void;
  setStatus: (id: string, status: ExceptionStatus, actor: { name: string; role: Role }) => void;
  addComment: (id: string, comment: ExceptionItem["comments"][number]) => void;
  approveLevel: (id: string, level: number, actor: { name: string; role: Role }) => void;
  setAnalysis: (id: string, a: RootCauseAnalysis) => void;
  setCategoryOverride: (id: string, category: ExceptionCategory | null, actor: { name: string; role: Role }) => void;
  upsertItem: (item: ExceptionItem, actor?: { name: string; role: Role }) => void;
  removeItem: (id: string) => void;
  /** Replace workspace state with data loaded from Lovable Cloud. */
  applyCloud: (payload: {
    items: ExceptionItem[];
    audit: AuditEvent[];
    analyses: Record<string, RootCauseAnalysis>;
    manualCategoryOverrides: Record<string, ExceptionCategory>;
  }) => void;
}




export const useExceptions = create<ExceptionState>((set, get) => ({
  // Start empty — real orgs should never see demo Acme exceptions. Demo accounts
  // get the seeded narrative via the `hydrate(true)` call from AppShell.
  items: [],
  audit: [],
  analyses: {},
  manualCategoryOverrides: {},
  hydrated: false,
  hydrate: (isDemo) => {
    if (get().hydrated) return;
    set({
      items: isDemo ? seedExc : [],
      audit: isDemo ? seedAudit : [],
      hydrated: true,
    });
  },
  setAnalysis: (id, a) => set((s) => ({ analyses: { ...s.analyses, [id]: a } })),

  setCategoryOverride: (id, category, actor) =>
    set((s) => {
      const next = { ...s.manualCategoryOverrides };
      if (category) next[id] = category;
      else delete next[id];
      return {
        manualCategoryOverrides: next,
        audit: [
          {
            id: `A-${Date.now()}`,
            at: new Date().toISOString(),
            actor,
            action: category ? `Re-classified → ${category}` : "Cleared category override",
            target: id,
            category: "exception",
          },
          ...s.audit,
        ],
      };
    }),
  setStatus: (id, status, actor) =>
    set((s) => ({
      items: s.items.map((e) => (e.id === id ? { ...e, status } : e)),
      audit: [
        {
          id: `A-${Date.now()}`,
          at: new Date().toISOString(),
          actor,
          action: `Updated status → ${status}`,
          target: id,
          category: "exception",
        },
        ...s.audit,
      ],
    })),
  addComment: (id, comment) =>
    set((s) => ({
      items: s.items.map((e) => (e.id === id ? { ...e, comments: [...e.comments, comment] } : e)),
    })),
  approveLevel: (id, level, actor) =>
    set((s) => ({
      items: s.items.map((e) => {
        if (e.id !== id) return e;
        const chain = e.approvalChain.map((step, i, arr) => {
          if (step.level === level) return { ...step, status: "approved" as const, at: "just now" };
          if (step.level === level + 1 && arr[i - 1]?.level === level) return { ...step, status: "pending" as const };
          return step;
        });
        const allApproved = chain.every((s) => s.status === "approved");
        return { ...e, approvalChain: chain, status: allApproved ? ("resolved" as const) : ("pending_approval" as const) };
      }),
      audit: [
        {
          id: `A-${Date.now()}`,
          at: new Date().toISOString(),
          actor,
          action: `Approved level ${level}`,
          target: id,
          category: "approval",
        },
        ...s.audit,
      ],
    })),
  upsertItem: (item, actor) =>
    set((s) => {
      const exists = s.items.some((e) => e.id === item.id);
      const items = exists
        ? s.items.map((e) => (e.id === item.id ? { ...e, ...item } : e))
        : [item, ...s.items];
      return {
        items,
        audit: actor
          ? [
              {
                id: `A-${Date.now()}`,
                at: new Date().toISOString(),
                actor,
                action: exists ? `Updated exception ${item.id}` : `Raised exception ${item.id}`,
                target: item.id,
                category: "exception",
              },
              ...s.audit,
            ]
          : s.audit,
      };
    }),
  removeItem: (id) => set((s) => ({ items: s.items.filter((e) => e.id !== id) })),
  applyCloud: (payload) =>
    set({
      items: payload.items,
      audit: payload.audit,
      analyses: payload.analyses,
      manualCategoryOverrides: payload.manualCategoryOverrides,
      hydrated: true,
    }),
}));

