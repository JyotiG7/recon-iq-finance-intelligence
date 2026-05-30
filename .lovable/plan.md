## Problem

Vishal (a real, non-demo user) reports two symptoms:

1. **Cannot create a reconciliation.**
2. **Old reconciliations he created have disappeared** after demo data was removed.

### Root cause

`src/pages/Reconciliations.tsx` (and several siblings: `Workspace.tsx`, `ReconciliationManager.tsx`, `Dashboard.tsx`, `ReconciliationEngine.tsx`, `RuleEngine.tsx`) currently does this at the very top of the component:

```tsx
const isDemo = useDemoMode();
if (!isDemo) {
  return <EmptyState ... action={{ label: "Upload data", to: "/upload" }} />;
}
```

For a non-demo user this short-circuits the entire page — so:
- The "New reconciliation" button is never rendered → can't create.
- Any reconciliations the user previously created (persisted under the `reconiq-reconciliations` zustand-persist key) are never read or rendered → "missing".

Additionally, `useReconciliations` is seeded with `reconciliations` from `src/lib/mock/data.ts` (13 demo `REC-2611-*` rows tied to ACME entities). Without filtering, the moment we un-gate the page a non-demo user would see those demo rows mixed in with their own.

## Fix (scoped to the Reconciliations flow only)

### 1. `src/pages/Reconciliations.tsx`
- Remove the early-return EmptyState for non-demo users.
- Always render the page header (including the **New reconciliation** button) and the table.
- For non-demo users, filter out the seed demo rows before the existing search/status filter runs. Treat a row as a demo seed when its `id` matches `^REC-2611-\d+$` **and** its `entity` starts with `ACME-`. Real user-created recs use `nextId()` → `REC-YYMM-NNN` for the current month, so they will not collide.
- When the filtered list is empty for a non-demo user, render an inline empty state inside the table area (keeping the New reconciliation button visible at the top) rather than replacing the whole page.

### 2. `src/pages/Workspace.tsx`
- Same pattern: drop the early-return EmptyState. Real users should be able to land on `/workspace?tab=upload&reconId=…` after creating a recon (this is exactly what `NewReconciliationDialog.submit(true)` navigates to). Today that route just shows the EmptyState and the upload form is unreachable.
- Keep the tab UI; rely on `UploadCenter`'s own demo/non-demo handling (it already branches at line 176).

### 3. `src/lib/stores/reconciliations.ts`
- No schema change. The persist key stays `reconiq-reconciliations`. We will not wipe the existing local-storage entries (so any recs Vishal had locally still load), we just stop hiding them in the UI.

### Out of scope (not changing in this fix)
- `Dashboard.tsx`, `ReconciliationManager.tsx`, `ReconciliationEngine.tsx`, `RuleEngine.tsx` — these have the same gating pattern but the user's report is specifically about creating and seeing reconciliations. We can revisit those in a follow-up; touching them now would expand scope beyond the reported bug.
- Per-user / per-org persistence of `useReconciliations`. Today the store is global per browser; making it org-scoped is a larger change and isn't required to unblock Vishal.

## Verification

- Sign in as a non-demo user → `/reconciliations` shows the page header, **New reconciliation** button, and either previously-created rows or an inline "No reconciliations yet" row (not a full-page empty state).
- Click **New reconciliation** → dialog opens, can submit, the new row appears in the table.
- Demo `REC-2611-*` / `ACME-*` rows are not shown to the non-demo user.
- Existing Vitest suites (`NewReconciliationDialog.test.tsx`, `ApprovalPanel.test.tsx`, `approvals.test.ts`) still pass.
