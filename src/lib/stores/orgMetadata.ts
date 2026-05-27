import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Extended organisation metadata that the backend `organizations` table doesn't
 * currently model. Persisted locally and keyed by org id so the Organizations
 * page, NewReconciliationDialog and workspace summaries can all read it back.
 */
export interface OrgExtras {
  parentEntity?: string;          // e.g. "ACME-HOLD" or free-text
  reconOwner?: string;            // primary reconciliation owner full name
  taxId?: string;                 // PAN / VAT / EIN etc.
  approvalHierarchy?: "single" | "two_level" | "three_level";
  defaultCurrency?: string;       // ISO 4217
  defaultEntity?: string;         // entity code chosen as default for this org
}

interface State {
  byOrg: Record<string, OrgExtras>;
  set: (orgId: string, extras: Partial<OrgExtras>) => void;
  get: (orgId: string | null | undefined) => OrgExtras;
  remove: (orgId: string) => void;
}

const EMPTY: OrgExtras = {};

export const useOrgMetadata = create<State>()(
  persist(
    (set, get) => ({
      byOrg: {},
      set: (orgId, extras) =>
        set((s) => ({
          byOrg: {
            ...s.byOrg,
            [orgId]: { ...(s.byOrg[orgId] ?? {}), ...extras },
          },
        })),
      get: (orgId) => (orgId ? get().byOrg[orgId] ?? EMPTY : EMPTY),
      remove: (orgId) =>
        set((s) => {
          const { [orgId]: _gone, ...rest } = s.byOrg;
          return { byOrg: rest };
        }),
    }),
    { name: "reconiq.org-metadata.v1" },
  ),
);

/** Currency LOV used across the app. */
export const CURRENCY_LOV: { code: string; label: string }[] = [
  { code: "USD", label: "USD — US Dollar" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "GBP", label: "GBP — Pound Sterling" },
  { code: "INR", label: "INR — Indian Rupee" },
  { code: "SGD", label: "SGD — Singapore Dollar" },
  { code: "AED", label: "AED — UAE Dirham" },
  { code: "JPY", label: "JPY — Japanese Yen" },
  { code: "AUD", label: "AUD — Australian Dollar" },
  { code: "CAD", label: "CAD — Canadian Dollar" },
  { code: "BRL", label: "BRL — Brazilian Real" },
  { code: "CHF", label: "CHF — Swiss Franc" },
  { code: "CNY", label: "CNY — Chinese Yuan" },
];

/** Approval hierarchy LOV. */
export const APPROVAL_HIERARCHY_LOV: { value: "single" | "two_level" | "three_level"; label: string }[] = [
  { value: "single", label: "Single approver" },
  { value: "two_level", label: "Two-level (Maker → Checker)" },
  { value: "three_level", label: "Three-level (Maker → Checker → CFO)" },
];

/** Build a 12-month period LOV centred on today, formatted "Mon YYYY". */
export function periodLOV(): string[] {
  const now = new Date();
  const out: string[] = [];
  for (let i = -6; i <= 5; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    out.push(d.toLocaleString("en-US", { month: "short", year: "numeric" }));
  }
  return out;
}

/** Compute the next period string ("Mon YYYY") after the given one. */
export function nextPeriod(period: string): string {
  const d = new Date(`${period} 01`);
  if (Number.isNaN(d.getTime())) return period;
  d.setMonth(d.getMonth() + 1);
  return d.toLocaleString("en-US", { month: "short", year: "numeric" });
}
