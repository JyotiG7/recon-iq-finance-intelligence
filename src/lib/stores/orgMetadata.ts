import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Extended organisation metadata. Persisted both locally (zustand) and in the
 * `public.org_metadata` Supabase table; the local cache makes synchronous reads
 * possible across the app while the table is the source of truth.
 */
export interface OrgExtras {
  parentEntity?: string;          // org id (uuid) of parent organisation
  reconOwner?: string;            // primary reconciliation owner full name
  taxId?: string;                 // PAN / VAT / EIN etc.
  approvalHierarchy?: "single" | "two_level" | "three_level";
  defaultCurrency?: string;       // ISO 4217
  defaultEntity?: string;         // entity code chosen as default for this org
  closePeriodEnd?: string;        // ISO date (yyyy-mm-dd) — end of current close period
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

/** Mapping between camelCase OrgExtras keys and snake_case DB columns. */
export const ORG_EXTRAS_FIELDS = {
  parentEntity: "parent_entity",
  reconOwner: "recon_owner",
  taxId: "tax_id",
  defaultCurrency: "default_currency",
  approvalHierarchy: "approval_hierarchy",
  defaultEntity: "default_entity",
  closePeriodEnd: "close_period_end",
} as const;

export type OrgExtrasDbRow = {
  organization_id: string;
  parent_entity?: string | null;
  recon_owner?: string | null;
  tax_id?: string | null;
  default_currency?: string | null;
  approval_hierarchy?: string | null;
  default_entity?: string | null;
  close_period_end?: string | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Convert a UI OrgExtras object to the snake_case row payload for the DB. */
export function toDbRow(orgId: string, extras: OrgExtras): OrgExtrasDbRow {
  const row: OrgExtrasDbRow = { organization_id: orgId };
  // parent_entity must be a valid uuid (it references another org id) — drop
  // legacy free-text values so the insert doesn't fail.
  row.parent_entity = extras.parentEntity && UUID_RE.test(extras.parentEntity) ? extras.parentEntity : null;
  row.recon_owner = extras.reconOwner?.trim() || null;
  row.tax_id = extras.taxId?.trim() || null;
  row.default_currency = extras.defaultCurrency || null;
  row.approval_hierarchy = extras.approvalHierarchy || null;
  row.default_entity = extras.defaultEntity || null;
  row.close_period_end = extras.closePeriodEnd || null;
  return row;
}

/** Convert a DB row to the camelCase OrgExtras shape used in UI/store. */
export function fromDbRow(row: OrgExtrasDbRow): OrgExtras {
  return {
    parentEntity: row.parent_entity ?? undefined,
    reconOwner: row.recon_owner ?? undefined,
    taxId: row.tax_id ?? undefined,
    defaultCurrency: row.default_currency ?? undefined,
    approvalHierarchy: (row.approval_hierarchy as OrgExtras["approvalHierarchy"]) ?? undefined,
    defaultEntity: row.default_entity ?? undefined,
    closePeriodEnd: row.close_period_end ?? undefined,
  };
}

/** Human-readable labels for snake_case audit field keys. */
export const FIELD_LABELS: Record<string, string> = {
  parent_entity: "Parent entity",
  recon_owner: "Reconciliation owner",
  tax_id: "Tax ID",
  default_currency: "Default currency",
  approval_hierarchy: "Approval hierarchy",
  default_entity: "Default entity",
  close_period_end: "Close period end",
};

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

/** Current calendar month formatted "Mon YYYY" (e.g. "May 2026"). */
export function currentMonthPeriod(): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1)
    .toLocaleString("en-US", { month: "short", year: "numeric" });
}
