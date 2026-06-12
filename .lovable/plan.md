# Fix: Closed Recon Freeze + Carry-Forward Visible in Workspace

Two issues from the attached doc:

## Issue 1 — Closed recons still expose mutating actions in the table 3-dot menu

On `/reconciliations`, the row 3-dot menu (Upload data / Close & roll over / Delete) is not freeze-guarded. A reconciliation with `status === "complete"` can still be uploaded into, rolled over again, or deleted. Only the detail panel (`ReconciliationManager.tsx`) is guarded.

**Fix in `src/pages/Reconciliations.tsx`** (the per-row `DropdownMenuContent`, lines ~184–205):
- Disable `Rename`, `Upload data`, `Close & roll over`, and `Delete` items when `r.status === "complete"`.
- Show a single non-interactive "Period closed" hint item at the top so users understand why.
- Keep the menu trigger usable (so users can still see the hint) but no mutating action fires.
- Use shadcn `DropdownMenuItem` `disabled` prop (it blocks the onClick and dims the row).

## Issue 2 — After rollover, carried-forward unmatched rows aren't actually matched in the new period

`closeAndRollover` already seeds `useEngineStats.resultsByRecon[newReconId].unmatchedA/B` with prior unmatched rows, but the Matching Dashboard runs `runMatch` against `stagedA/stagedB` only (the freshly uploaded Jun-26 files). The carried May-26 rows are never fed into the matcher or the rule engine, so they don't appear in the breakdown chart, source tables, or unmatched list of the new run.

**Fix:**

1. **`src/lib/stores/engineStats.ts`** — add a dedicated, persistent carry-forward field that survives runs:
   - Extend state with `carriedByRecon: Record<string, { a: ParsedTxn[]; b: ParsedTxn[] }>`.
   - Add `setCarried(reconId, { a, b })` and `clearCarried(reconId)` actions.
   - Persist + row-cap alongside `resultsByRecon`.

2. **`src/lib/stores/reconciliations.ts`** — in `closeAndRollover`, also call `engine.setCarried(item.id, { a: carriedA, b: carriedB })`. Keep the existing `setResults` seed so the dashboard renders rows immediately before the first run.

3. **`src/pages/ReconciliationEngine.tsx`** —
   - Read `carried = useEngineStats((s) => s.carriedByRecon[activeReconId])`.
   - When deriving `sourceA`/`sourceB` for the matcher, merge carried rows on top of `stagedA.rows` / `stagedB.rows`. Tag each carried row with a `__carried: true` flag (non-enumerable in the type or via metadata on `ParsedTxn`) so we can render a "Carried from May 2026" chip in the source tables and unmatched list.
   - Pass merged sources to `runMatch` so both the rule engine pass and the standard exact/fuzzy passes consider them.
   - Show a banner above the breakdown: "N carried-forward rows from {prior period} included in this run" with a "Clear carry-forward" button (calls `clearCarried`).
   - After a successful matcher run, drop carried rows that were matched from the carried set so re-runs don't double-count.

4. **`src/lib/recon/types.ts`** — add optional `carriedFrom?: { reconId: string; period: string }` to `ParsedTxn` metadata so the chip can render without a parallel lookup.

5. **`src/components/recon/`** source-table rows and the unmatched list — render a small "Carried from {period}" chip when `row.carriedFrom` is present (reuse existing badge styling from the Exceptions page).

## Out of scope
- Rule engine "created rule not firing" debugging (separate row in the sheet — needs its own investigation pass).
- Period/entity filter additions on Manager (already shipped).
- Approval workflow design doc ("How will the approval process work").

## Files touched
- `src/pages/Reconciliations.tsx`
- `src/lib/stores/engineStats.ts`
- `src/lib/stores/reconciliations.ts`
- `src/pages/ReconciliationEngine.tsx`
- `src/lib/recon/types.ts`
- Source-table + unmatched-list components in `src/components/recon/` (chip rendering)
