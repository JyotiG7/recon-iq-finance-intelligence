import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { idbStorage } from "./persistStorage";
import type { Role } from "@/lib/types";

export type ApprovalStatus = "pending" | "reviewed" | "approved" | "rejected";
export type ApprovalAction = "review" | "approve" | "reject" | "comment" | "reopen";

export interface ApprovalEvent {
  id: string;
  matchId: string;
  action: ApprovalAction;
  actorRole: Role;
  actorLabel: string;
  comment?: string;
  /** Diff of fields changed in this event, e.g. { status: ['pending','approved'] } */
  changes?: Record<string, [string, string]>;
  at: string; // ISO
}

export interface ApprovalRecord {
  matchId: string;
  status: ApprovalStatus;
  reviewedBy?: { role: Role; label: string; at: string };
  approvedBy?: { role: Role; label: string; at: string };
  rejectedBy?: { role: Role; label: string; at: string };
  events: ApprovalEvent[];
}

interface State {
  records: Record<string, ApprovalRecord>;
  review: (matchId: string, actor: { role: Role; label: string }, comment?: string) => void;
  approve: (matchId: string, actor: { role: Role; label: string }, comment?: string) => void;
  reject: (matchId: string, actor: { role: Role; label: string }, comment?: string) => void;
  comment: (matchId: string, actor: { role: Role; label: string }, text: string) => void;
  reopen: (matchId: string, actor: { role: Role; label: string }) => void;
  clear: () => void;
}

function ensure(records: Record<string, ApprovalRecord>, matchId: string): ApprovalRecord {
  return (
    records[matchId] ?? {
      matchId,
      status: "pending",
      events: [],
    }
  );
}

function logEvent(
  rec: ApprovalRecord,
  e: Omit<ApprovalEvent, "id" | "at" | "matchId">,
  matchId: string,
): ApprovalRecord {
  const evt: ApprovalEvent = {
    id: `${matchId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    matchId,
    at: new Date().toISOString(),
    ...e,
  };
  return { ...rec, events: [evt, ...rec.events] };
}

export const useApprovals = create<State>()(
  persist(
    (set) => ({
      records: {},
      review: (matchId, actor, comment) =>
        set((s) => {
          const prev = ensure(s.records, matchId);
          if (prev.status === "approved" || prev.status === "rejected") return s;
          const stamp = { role: actor.role, label: actor.label, at: new Date().toISOString() };
          const next: ApprovalRecord = logEvent(
            { ...prev, status: "reviewed", reviewedBy: stamp },
            {
              action: "review",
              actorRole: actor.role,
              actorLabel: actor.label,
              comment,
              changes: { status: [prev.status, "reviewed"] },
            },
            matchId,
          );
          return { records: { ...s.records, [matchId]: next } };
        }),
      approve: (matchId, actor, comment) =>
        set((s) => {
          const prev = ensure(s.records, matchId);
          const stamp = { role: actor.role, label: actor.label, at: new Date().toISOString() };
          const next: ApprovalRecord = logEvent(
            { ...prev, status: "approved", approvedBy: stamp },
            {
              action: "approve",
              actorRole: actor.role,
              actorLabel: actor.label,
              comment,
              changes: { status: [prev.status, "approved"] },
            },
            matchId,
          );
          return { records: { ...s.records, [matchId]: next } };
        }),
      reject: (matchId, actor, comment) =>
        set((s) => {
          const prev = ensure(s.records, matchId);
          const stamp = { role: actor.role, label: actor.label, at: new Date().toISOString() };
          const next: ApprovalRecord = logEvent(
            { ...prev, status: "rejected", rejectedBy: stamp },
            {
              action: "reject",
              actorRole: actor.role,
              actorLabel: actor.label,
              comment,
              changes: { status: [prev.status, "rejected"] },
            },
            matchId,
          );
          return { records: { ...s.records, [matchId]: next } };
        }),
      comment: (matchId, actor, text) =>
        set((s) => {
          if (!text.trim()) return s;
          const prev = ensure(s.records, matchId);
          const next = logEvent(
            prev,
            { action: "comment", actorRole: actor.role, actorLabel: actor.label, comment: text.trim() },
            matchId,
          );
          return { records: { ...s.records, [matchId]: next } };
        }),
      reopen: (matchId, actor) =>
        set((s) => {
          const prev = ensure(s.records, matchId);
          if (prev.status === "pending") return s;
          const next: ApprovalRecord = logEvent(
            { ...prev, status: "pending", approvedBy: undefined, rejectedBy: undefined },
            {
              action: "reopen",
              actorRole: actor.role,
              actorLabel: actor.label,
              changes: { status: [prev.status, "pending"] },
            },
            matchId,
          );
          return { records: { ...s.records, [matchId]: next } };
        }),
      clear: () => set({ records: {} }),
    }),
    { name: "match-approvals", storage: createJSONStorage(() => idbStorage) },
  ),
);

/* ---------------- role mapping ---------------- */

/** Reviewer roles can mark matches reviewed and add comments. */
export const REVIEWER_ROLES: Role[] = ["analyst", "manager", "controller", "cfo"];
/** Approver roles can finalize approve/reject. */
export const APPROVER_ROLES: Role[] = ["controller", "cfo"];

export function isReviewer(role: Role) {
  return REVIEWER_ROLES.includes(role);
}
export function isApprover(role: Role) {
  return APPROVER_ROLES.includes(role);
}

export function approvalLabel(s: ApprovalStatus): string {
  return ({ pending: "Pending", reviewed: "Reviewed", approved: "Approved", rejected: "Rejected" } as const)[s];
}
