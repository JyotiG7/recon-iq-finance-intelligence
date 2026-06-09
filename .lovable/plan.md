# End-to-end QA test: sample reconciliation for VS Associates Limited

Target org: **VS Associates Limited** (`vishal-saxena-s-workspace-31bbf3`, id `1748fbec-…d26a92`) — interpreting "Vishal saxena data".

## 1. Generate sample Excel files
Create two small .xlsx workbooks under `/mnt/documents/` (also accessible to upload):
- `ar_subledger.xlsx` (Source A — AR): 8 rows, columns `invoice_id, customer, invoice_date, amount, currency`.
- `invoice_register.xlsx` (Source B — Invoices): 8 rows, columns `invoice_no, customer_name, date, amount, currency`.
- Seed 6 clean matches, 1 amount mismatch (exception), 1 missing-in-B (exception). Current close period (Jun 2026).

## 2. Create the reconciliation in-app
Drive the preview browser as the logged-in VS Associates user:
- Open `/reconciliations`, click **New Reconciliation**.
- Name: `AR ↔ Invoices QA Sample`, Entity: org's default, Type: **AR**, Period: auto (current close — Jun 2026), Owner: current user, Currency: org default, SLA: 36h.
- Confirm new ID follows `REC-2606-###` prefix (validates period→YYMM sync fix).

## 3. Upload both sources
- Go to engine workspace for the new recon, upload `ar_subledger.xlsx` as Source A, `invoice_register.xlsx` as Source B via the Smart Upload dropzone.
- Confirm uploads land in the per-recon slot (no leakage to other recons).

## 4. Run the matching engine
- Click **Run reconciliation**.
- Expect: 6 matched, 2 exceptions (1 amount mismatch routed to Exceptions, 1 unmatched).
- Verify `last_run` timestamp, status moves to `review`, matched/total/exceptions/value persist to DB.

## 5. Validate the 4 behaviours
1. **SLA**: badge shows live countdown from `lastRunAt`/`createdAt`; refresh page → still counts down (not static "36h").
2. **Run/period**: header eyebrow reads `REC-2606-### · <entity> · Jun 2026`; dashboard "Close Overview" filters to Jun 2026 and includes this recon's KPIs.
3. **Playback Theater**: open it on the new recon → timeline rebuilt from persisted matches (6 accept events + exceptions), cursor resets to 0. Switch to another recon via URL `?reconId=` → playback rebuilds, no stale events.
4. **No leakage**: switch back to manager → only VS Associates rows visible; no seed/demo entries.

## 6. Report
Screenshot each of the 4 validations, summarise pass/fail. No code changes expected; if a regression surfaces, stop and report before fixing.

## Technical notes
- Uses generated xlsx via `openpyxl` (script in `/tmp/`).
- Browser actions need the user already signed in to the preview as a VS Associates member; if the browser hits the auth wall I'll stop and ask.
- Destructive actions (delete, close & rollover) will NOT be triggered.
- Test artefacts (xlsx files, screenshots) saved to `/mnt/documents/qa-recon/`.
