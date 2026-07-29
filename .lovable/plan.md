## What's happening (confirmed)

Your reconciliation *headers* are saved in the cloud — 13 rows exist in the `reconciliations` table, including ones from May and June. Nothing is being deleted.

But everything inside a reconciliation is stored only in your **browser's local storage** (IndexedDB):

- uploaded Source A / Source B datasets (`reconiq.upload.v2`)
- match results, unmatched rows, engine summary (`engine-stats-v1`)
- exceptions (in-memory only — these vanish on a simple page refresh)
- approvals, learning, rule telemetry

Cloud check: `transactions` = 0 rows, `matches` = 0, `uploaded_dataset_summaries` = 0, `upload_versions` = 0, `exceptions_v2` = 0. So when the browser evicts local data (Safari/ITP clears IndexedDB after ~7 days of no visit; also private windows, "clear browsing data", a different browser or device), the recon opens with a header but no data — matched/total show as 0.

## Fix: full server persistence

Every reconciliation's working data moves to the cloud database, keyed to the recon, and loads on open. Local storage stays only as a fast cache.

### 1. Schema
The needed tables already exist but aren't linked to a reconciliation. Migration adds:
- `reconciliation_id` (FK → `reconciliations`) on `uploaded_dataset_summaries`, `upload_versions`, `transactions`, `matches`, `exceptions_v2`
- a `recon_datasets` payload table holding the parsed rows + column mapping per side, so an uploaded file can be fully restored
- a `recon_results` table holding the engine output per recon (matches, unmatched, summary counters, last run timestamp)
- org-scoped RLS (members read/write their own org only) plus the required GRANTs on each new table

### 2. Save path
- On upload: after parsing a file, write the dataset (rows + mapping + file name) to the cloud alongside the existing local store.
- On run / accept / reject / recalculate: persist the match set, unmatched rows and summary to `recon_results`.
- On exception create/status change: persist to the exceptions table instead of memory only.
- Writes are debounced and fire-and-forget with an error toast if they fail, so the UI stays responsive.

### 3. Load path
- Opening a reconciliation hydrates datasets, results and exceptions from the cloud when the local cache is empty or older than the server copy.
- Loading and empty states are shown while hydration runs so a slow fetch never looks like "data gone".

### 4. Backfill for what's on your machine now
A one-time migration step: if a recon has local data but no cloud copy, push it up on first open. Any recon whose data was already evicted from your browser can't be recovered — it was never sent to the server. Datasets would need re-uploading for those.

### Technical notes
- Row volume: `transactions`-style storage is per row; large uploads are chunked into batched inserts and the results payload is capped the same way `engine-stats` caps rows today.
- Files themselves aren't stored, only parsed rows + mapping; add storage buckets later if you want the original .xlsx retained.
- Existing edge functions (`ingest-transactions`, `reconcile-run`) already write to these tables; the new columns keep them compatible.
