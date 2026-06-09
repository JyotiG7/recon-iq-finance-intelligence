## Plan to fix the 11 reported issues

### 1) Stop cross-entity / cross-organization leakage
- Scope reconciliation hydration to the active organization in normal app views, even for admin users.
- Keep any all-organization admin visibility out of the Reconciliation Manager / Workspace / Dashboard paths.
- Fix the real-organization entity values so filters compare the same stable value that rows store.

### 2) Make reconciliation selection deterministic everywhere
- Add URL `reconId` handling to Workspace so Matching and Exceptions use the requested old reconciliation instead of the latest/global selection.
- Update table/list navigation buttons to include `?reconId=...` and set the selected reconciliation before opening Engine, Workspace, Upload, or Exceptions.
- Fix the Reconciliation Engine header, description, active banner, and data source selection to use the active reconciliation, not the first mock/seed reconciliation.

### 3) Restore old reconciliation data in Matching Dashboard
- Wait for persisted upload/results stores to hydrate before showing empty states or clearing match results.
- Rehydrate matches, unmatched rows, and KPIs from the per-reconciliation engine results store whenever `reconId` changes.
- Avoid demo fixture fallback for real reconciliations without staged data.

### 4) Restore old reconciliation data in Exception Review
- Scope exceptions from the URL/active reconciliation consistently.
- Rebuild visible exceptions from persisted per-reconciliation engine results, including rejected matches and unmatched rows, so the Exceptions page matches the KPI count for old recons.
- Keep the existing filters, category tabs, and impact/non-impact toggle working after rehydration.

### 5) Fix Playback Theater correctness and layout
- Build playback timelines from the selected reconciliation’s persisted matches/unmatched results when available.
- Only use seed/sample playback for demo seed reconciliations.
- Reset playback cursor/selection when changing runs, and key the overlay by reconciliation ID.
- Make the playback layout scroll safely at medium widths so the left stats column is always visible.

### 6) Fix Close Overview period behavior
- Initialize Dashboard period from the top close-period setting when available.
- Ensure Dashboard KPIs, entity status, readiness labels, and financial impact all use the selected period.
- Fix the live entity rollup to group only the period-filtered reconciliations, not all periods.

### 7) Fix SLA, Last Run, and Recon ID behavior
- Render SLA and Last Run using live helper functions in every reconciliation list/table, not raw stored values.
- Map persisted `created_at` / ISO `last_run` into `createdAt` / `lastRunAt` so old rows age correctly after reload.
- When a reconciliation period changes, regenerate the display ID prefix from that period and migrate local per-recon uploads/results/exceptions from the old ID to the new ID.
- Default new reconciliation period from the active close period, so May close creates `REC-2605-###` instead of June IDs.

### 8) Validate fixes
- Run the relevant unit/e2e tests for reconciliation manager, engine, dashboard, exceptions, and playback.
- Manually verify the flows in preview: entity filter, period filter, old recon matching data, old recon exceptions, dashboard May/June switch, playback old recon, SLA/Last Run, and May-period ID generation.