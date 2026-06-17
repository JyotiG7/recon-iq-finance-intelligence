# Fix 2 critical issues

## Issue 1 — Playback Theater bottom transport bar hidden behind taskbar

**Root cause:** `PlaybackTheater` uses `fixed inset-0` (= `100vh`). On Windows/Edge the bottom transport bar gets clipped because the inner grid body grows on smaller heights and the page doesn't use the dynamic viewport unit. The bottom "controls strip" (Play/Pause/Scrubber) ends up below the visible viewport.

**Fix in `src/components/recon/PlaybackTheater.tsx`:**
- Switch root container from `fixed inset-0` to `fixed inset-0 h-[100dvh] max-h-[100dvh]` so it honors the dynamic viewport on Windows/mobile.
- Add `shrink-0` to the header and transport bar (transport already has it) and ensure the body grid has `min-h-0 overflow-hidden` (already does) — also add `overflow-y-auto` on the stage column for short viewports.
- Reduce vertical paddings (`py-3 → py-2.5` on header, `p-4 → p-3` on body) so the layout fits a ~720px-tall viewport without clipping.
- Wrap stat tiles column with `pb-2` and tighten transport bar to `py-2.5` so the controls strip is always visible.

## Issue 2 — After rollover, prior unmatched + open exceptions must be reconciled

The store (`closeAndRollover`) already calls `engineStats.setCarried` and pre-seeds unmatched rows, but:

1. The **Reconciliation Manager** detail view (`/reconciliations/manage`) does not surface carried rows — `DetailStats.total` only uses `selected.total || staged rows`, ignoring carried rows. Result: the new period appears empty until the user re-runs the engine.
2. The **Matching Dashboard** (`ReconciliationEngine.tsx`) merges carried rows into `sourceA/B` (good) but `runMatchAction` does not auto-run on first navigation — the user sees "2 rows / 1 row" because carried rows are only injected once they re-run. Worse: when re-running, the engine doesn't include open **exceptions** from the prior period as additional input rows.

**Fix:**

### a) `src/lib/stores/reconciliations.ts → closeAndRollover`
- Also seed the rolled-over recon's `total` from carried rows + carried exceptions so the Manager and dashboard cards show non-zero counts immediately (currently `total: cur.exceptions ?? 0`). Change to `total: carriedA.length + carriedB.length + (cur.exceptions ?? 0)`.

### b) `src/pages/ReconciliationEngine.tsx`
- On mount, if `carried` exists and there are no `matches` yet (`!hasResults`), auto-trigger `runMatchAction` once so carried rows are reconciled against any newly uploaded rows without manual click.
- Include exceptions from the prior period as carry-forward inputs: when building `mergeCarried`, also append rows derived from `useExceptions` items with `carriedFrom.reconId === priorReconId` and `status === "carried_forward"`, mapped via `exceptionToParsedTxn` (small helper added in the same file).
- Show carried-row counts in the `SourcePanel` header (`Source A — name · N rows (incl. K carried)`).

### c) `src/pages/ReconciliationManager.tsx`
- In `DetailStats`, when `selected` has carried rows (`useEngineStats.carriedByRecon[selected.id]`), include them in `effectiveTotal` so the period summary reflects pre-seeded rows.

## Files touched
- `src/components/recon/PlaybackTheater.tsx`
- `src/lib/stores/reconciliations.ts`
- `src/pages/ReconciliationEngine.tsx`
- `src/pages/ReconciliationManager.tsx`

## Out of scope
- No backend/schema changes; carry-forward already persists via existing engineStats + exceptions stores.
- No visual redesign of Playback — only layout sizing tweaks.
