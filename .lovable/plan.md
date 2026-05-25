## Goal

Let users create a named reconciliation directly from the Reconciliations page, rename existing ones, and delete those they no longer need. Today the "New reconciliation" button just routes to the upload screen and the list comes from a static mock array, so nothing can be added or removed.

## What to build

1. **Reconciliations store** (`src/lib/stores/reconciliations.ts`)
   - Zustand store seeded from `reconciliations` mock array, persisted to localStorage.
   - Actions: `create({ name, entity, type, period, owner, currency })`, `rename(id, name)`, `remove(id)`.
   - New rows get an auto ID like `REC-YYMM-NNN`, status `not_started`, zero matched/exceptions, sensible SLA defaults.

2. **New Reconciliation dialog** (`src/components/recon/NewReconciliationDialog.tsx`)
   - shadcn `Dialog` with form: Name (required), Entity (Select from `entities`), Type (AR / AP / Bank / Intercompany), Period (default `currentPeriod`), Owner, Currency (auto-fills from entity, editable).
   - Primary button "Create reconciliation" calls store action, toasts success, closes.
   - Secondary "Create & upload data" also navigates to `/workspace?tab=upload` after create.

3. **Rename dialog** (same file, lightweight variant) — single name input, prefilled.

4. **Reconciliations page updates** (`src/pages/Reconciliations.tsx`)
   - Pull list from store instead of mock import (store still re-exports the seed).
   - Wire "New reconciliation" header button to open the create dialog (replace the `navigate("/workspace?tab=upload")` call).
   - Add an actions column with a `MoreHorizontal` dropdown per row: **Rename**, **Delete** (with confirm via `AlertDialog`), **Open playback** (existing behaviour stays available).
   - Toast on rename / delete; deleting also clears `playbackRun` if it matches.

5. **No backend / schema changes.** Pure frontend on top of the existing mock data, matching how the rest of the page works today. Semantic tokens only (rounded-xl card, rounded-lg buttons, `shadow-card`).

## Out of scope

- Persisting reconciliations to Supabase (the page is still mock-driven; can be a follow-up).
- Changing the Workspace / upload flow.
- Bulk actions or multi-select.
