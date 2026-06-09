## Test Plan: Validate Reconciliation Fixes

Run a mix of automated checks and live browser walkthroughs against the preview to confirm the recent fixes hold.

### 1. Automated checks
- `bun run lint:tokens` — confirm no raw-color regressions in touched files.
- `bunx vitest run` — run unit suite (covers `ApprovalPanel`, `NewReconciliationDialog`, `buildException`, `currency`, `design-tokens`).
- `bunx playwright test e2e/reconciliations.spec.ts e2e/dashboard.spec.ts e2e/exceptions.spec.ts` — targeted e2e for the screens we changed.

### 2. Browser walkthrough (preview)
Open the preview and verify each of the 11 originally-reported issues:

1. **Cross-entity leakage** — Switch active org; Reconciliation Manager only shows that org's rows.
2. **Cross-recon leakage in Workspace** — Open two reconciliations in turn; matches/KPIs swap correctly with `reconId`.
3. **Engine header** — `/engine?reconId=...` shows the selected recon's name + period, not the first seed.
4. **Dashboard period** — Default selected period matches the org's active close period; KPIs/entity rollup filter to it.
5. **Old-month dashboard data** — Switch to May 2026; no June data leaks in.
6. **Exception Review hydration** — Open an older recon; exceptions list rebuilds from persisted results, filters still work.
7. **Playback Theater data** — Old recon uses persisted matches (not seed); demo recon still shows seed timeline.
8. **Playback cursor reset** — Change selected run; cursor + selection reset to start.
9. **Playback responsive layout** — At ~940 px width (current viewport) the left stats column stays visible.
10. **SLA live countdown** — `Reconciliations` page shows decreasing hours derived from `createdAt`/`lastRunAt`.
11. **New recon period default + display_id sync** — Create a recon (defaults to active close period); edit its period and confirm `REC-YYMM-###` prefix updates.

### 3. Reporting
Capture a screenshot per fix and summarize pass/fail. If anything regresses, list the file + symptom; no code changes in this pass.

### Technical notes
- Browser session shares the preview's Supabase auth. If a login wall appears I'll stop and ask you to sign in first.
- Destructive actions (delete recon, close & rollover) will be skipped unless you confirm.
- Vitest/Playwright run headless in the sandbox; failures are reported with file + line.
