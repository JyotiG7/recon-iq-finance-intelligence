# Seed REC-2606-001 with matches + exceptions via script, then validate playback

## 1. Inspect the schema briefly
Read the columns/expected fields for `matches`, `exceptions_v2`, `transactions`, `reconciliation_runs`, and `uploaded_dataset_summaries` so the seeded rows match what `useEngineStats`, PlaybackTheater, and the engine header read at runtime.

## 2. Seed script (`/tmp/seed_qa_recon.ts`, run with bun)
Using `@supabase/supabase-js` with `SUPABASE_SERVICE_ROLE_KEY`:
- Look up `REC-2606-001` (org `1748fbec…`).
- Insert 8 `transactions` rows for source A and 7 for source B from the two xlsx fixtures (parse via `xlsx` lib).
- Insert 6 `matches` rows (confidence 0.95-1.0, status `accepted`) referencing the tx pairs.
- Insert 2 `exceptions_v2` rows: one `amount_mismatch` (INV-3007, $200 diff), one `missing_in_b` (INV-3008).
- Insert 1 `reconciliation_runs` row (status `complete`, matched=6, total=8, exceptions=2, value=sum of A).
- Update `reconciliations` row: matched=6, total=8, exceptions=2, status=`review`, `last_run`=now ISO, `value`=sum.
- Insert 2 `uploaded_dataset_summaries` rows so the engine knows both sources are staged.

## 3. Browser validation pass (read-only)
With the recon hydrated:
1. **Engine header** — open Workspace for REC-2606-001, screenshot eyebrow shows `REC-2606-001 · Sanjay Gupta's Workspace · Jun 2026`.
2. **SLA live countdown** — manager row badge counts down from `last_run`; refresh → still ticking, not static 36h.
3. **Playback Theater** — open it; timeline rebuilds from persisted matches (6 accept events). Switch to a different recon via `?reconId=` (create a tiny REC-2605-001 stub if needed) → cursor resets to 0, events repopulate.
4. **Dashboard rollup** — `/` → "Close Overview" filters to Jun 2026 and includes the seeded KPIs.
5. **Exceptions** — `/exceptions` shows the 2 seeded items for REC-2606-001 only.

## 4. Report
Screenshot each validation, summarise pass/fail. No code changes expected. If a regression surfaces, stop and surface it before touching code.

## Technical notes
- All inserts go through service role to bypass RLS; UUIDs generated client-side.
- Script idempotency: delete prior `matches`/`exceptions_v2`/`runs` for this recon before re-seeding.
- Files: `ar_subledger.xlsx`, `invoice_register.xlsx` already in `/mnt/documents/qa-recon/`.
- No destructive actions on other orgs/recons.
