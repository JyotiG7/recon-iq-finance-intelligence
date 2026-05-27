# Fix: Organizations, Settings, Reconciliation Manager

Scope is strictly the issues listed. No backend schema changes — extended fields (parent entity, recon owner, tax ID, currency, approval hierarchy) keep living in the existing local `useOrgMetadata` store, but are now surfaced everywhere and made editable.

---

## 1. Organizations page (`src/pages/Organizations.tsx`)

**Issue → Fix**

- *Parent Entity / Recon Owner / Tax ID / Default Currency / Approval Hierarchy "missing"* — fields exist in the create dialog but are invisible in the All Organizations table. Add five new columns to that table (Parent, Recon owner, Tax ID, Currency, Approval), reading from `useOrgMetadata.byOrg[org.id]`.
- *All fields should be editable, even for verified orgs* — replace the static rows in the active-org "tree" block with inline editable controls (Input + Select). Save writes through `useOrgMetadata.set(...)`; org **name** continues to save via `supabase.from('organizations').update`. No KYC gating on these UI-only fields.
- *Org Tree once parent is associated* — under the active org card, render a compact ASCII tree built by grouping `rows` by their `parentEntity` (from metadata). Top-level orgs first, then children indented. Falls back to "No parent links yet" when empty.
- *"KYC is pending — what is this?"* — add an inline help popover (info icon next to the KYC badge) explaining: "KYC verifies your organisation's legal identity. Until verified you can read data but can't write transactions, matches or rules." Link to `/onboarding/kyc`.
- *Tax ID entered in KYC but not visible* — when loading orgs, also fetch the latest `org_kyc_submissions.tax_id` per org id (single query, `in` filter) and, if `useOrgMetadata.get(orgId).taxId` is empty, hydrate it from the KYC row so it shows in the table and is editable.

## 2. Settings page (`src/pages/Settings.tsx`)

- *Default entity should follow the entity selected at the top* — read the active org from `useAuth().org` and the selected entity from the top entity switcher (already in `Sidebar` / `TopBar`; lives in `useReconciliations` filters or `useAuth`). Pre-select / highlight the matching button in the "Default entity" grid, and label it "Currently active". Clicking another entity persists as the user's default via `useOrgMetadata.set(activeOrg.id, { defaultEntity: code })` (add `defaultEntity` to the `OrgExtras` interface).

## 3. Reconciliation Manager (`src/pages/ReconciliationManager.tsx`, `NewReconciliationDialog.tsx`, `reconciliations.ts`)

- *Reconciliation details not updatable* — add an `EditReconciliationDialog` (refactor of `NewReconciliationDialog`, sharing the same fields: name, entity, type, period, owner, currency, SLA, approval hierarchy). Wire a new **Edit** button next to Rename/Delete. Add `update(id, patch)` to the `useReconciliations` store. Rename button stays as a quick action.
- *Manage page split in 2* — keep the list+detail layout but make it collapsible: add a toggle that hides the left list and lets the detail span full-width (state persisted in the recon store as `detailFullWidth`). Default remains the two-pane view.
- *Currency falls back to Organization* — in `useReconciliations.create`, when `input.currency` is empty/undefined, use `useOrgMetadata.get(activeOrgId).defaultCurrency` (passed in from the dialog) before falling back to entity currency. Apply the same fallback in the Edit dialog. Document the precedence: dataset → recon → org default → entity default.
- *Entity ID showing UUID instead of name* — `entityName()` in `ReconciliationManager.tsx` only checks demo entities. Extend it to also look up `userOrgs` (load via the same `organization_members` query already used in `NewReconciliationDialog`) and return the org `name` when the code matches an org UUID. Apply in both the list row and the detail header.
- *Value coming as zero* — when `selected.value === 0` and `selected.total > 0`, compute the displayed value from the active upload slot for that recon: sum `Math.abs(amount)` over `sourceA?.rows ?? []` + `sourceB?.rows ?? []`. If still zero, show "—" instead of `$0.00`. The stored `value` is also refreshed by `applyRunResult` whenever a run completes (extend `RunResult` with optional `value`, and have `ReconciliationEngine` pass the matched sum).

---

## Technical notes

- `OrgExtras` gains two optional fields: `defaultEntity?: EntityCode | string` and (already present) `defaultCurrency`. Local-storage only; no migration needed.
- `useReconciliations` gains `update(id, patch: Partial<ReconciliationSummary>)` and an optional `detailFullWidth: boolean` flag.
- `applyRunResult` signature extended with optional `value: number`; existing callers stay valid.
- No new tables, no edge-function changes, no auth changes.
- Files touched:
  - `src/pages/Organizations.tsx` (columns, inline edit, KYC help, org tree, KYC tax-id hydrate)
  - `src/pages/Settings.tsx` (default entity reflects active org)
  - `src/pages/ReconciliationManager.tsx` (edit button, collapsible layout, entity name resolution, value fallback)
  - `src/components/recon/NewReconciliationDialog.tsx` → extract a shared `ReconciliationFormFields` + add `EditReconciliationDialog`
  - `src/lib/stores/reconciliations.ts` (`update`, `detailFullWidth`, currency fallback, value in run result)
  - `src/lib/stores/orgMetadata.ts` (add `defaultEntity` field)

No design-token violations introduced (all new UI reuses existing semantic tokens and shadcn primitives).
