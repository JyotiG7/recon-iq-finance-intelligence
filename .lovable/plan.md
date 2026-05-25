## Problem with the current workflow

Today the flow is disconnected:

- **Reconciliation Manager** lets you pick a reconciliation and click **Add data**, navigating to `/upload?reconId=…`.
- **`UploadCenter`** (also embedded in `Workspace → Data Upload`) ignores `reconId`. It writes to a **single global** `sourceA` / `sourceB` slot in `useUploadStore` ([`src/lib/stores/upload.ts`](src/lib/stores/upload.ts)).
- Result: every reconciliation shares the same two staged files. Uploading data for "AR – Top 50 customers" silently overwrites whatever was staged for "Bank – HSBC USD", and the upload screen never shows which reconciliation the data belongs to.

The user wants Data Upload to always be **scoped to a chosen reconciliation**, and to be **prompted to pick one** if none is selected.

## What to build

### 1. Per-reconciliation upload slots
Refactor `useUploadStore` so datasets are keyed by `reconId`:

```text
byRecon: Record<reconId, { sourceA?, sourceB?, sourceAStagedAt?, sourceBStagedAt? }>
```

API becomes `setSource(reconId, side, ds)`, `clearSource(reconId, side)`, `getSlot(reconId)`. Add a one-time migration that, on hydrate, moves any pre-existing global `sourceA`/`sourceB` under the currently-selected `reconId` (or drops them if none).

### 2. Reconciliation context in UploadCenter
- Resolve active `reconId` in this order: `?reconId=` URL param → `useReconciliations().selectedId`.
- If resolved → call `select(reconId)` to keep the store in sync and render a **scope banner** at the top of `UploadCenter`:
  - Shows reconciliation name, ID, type, entity, period.
  - **Change** button opens a small picker (shadcn `Select` over existing items) + "Create new reconciliation" link that opens `NewReconciliationDialog`. Choosing one updates `selectedId` and URL.
- If **no `reconId` resolved** → render a **blocker card** in place of the dropzone:
  - Headline: "Pick a reconciliation to upload data into".
  - Same picker + "Create new" link.
  - Dropzone, sheet picker, mapping UI, demo seeders, and Stage-as-Source buttons are all disabled until a reconciliation is chosen.

### 3. Wire all upload entry points
- Sidebar "Data Upload" (`/workspace?tab=upload`) → blocker if no `selectedId`.
- Manager "Add data" already passes `?reconId=` → just consumed by UploadCenter.
- Reconciliations table row → add an **Upload data** affordance that calls `select(r.id)` and navigates to `/workspace?tab=upload` (or `/upload?reconId=…`).
- `Workspace` reads `reconId` from URL and forwards into `UploadCenter` (URL is the source of truth, so no prop drilling needed beyond what URL already gives).

### 4. Surface scoping everywhere it matters
- `StagedCard` reads from the per-recon slot, so each reconciliation shows only its own staged files.
- Reconciliation Manager detail panel shows "Source A staged · Source B staged" chips for the selected reconciliation, computed from `byRecon[selected.id]`.
- "Open Reconciliation Engine" CTA (visible when both sides are staged) passes `?reconId=…` so the engine knows which slot to run.

### 5. Engine read path
`ReconciliationEngine` currently pulls from the global `sourceA`/`sourceB`. Update it to read `byRecon[activeReconId]` using the same resolution rule (URL → selectedId), and show the active reconciliation name in its header. No matching-logic changes — only the data source.

## Out of scope
- Backend persistence of uploads (still local/IndexedDB via existing `idbStorage`).
- Multi-file (>2 sources) per reconciliation.
- Sharing uploaded data across reconciliations.
- Auth/RLS changes; this is purely client-side state plumbing on top of existing mocks.

## Files touched

- `src/lib/stores/upload.ts` — per-recon shape + migration + new selectors.
- `src/pages/UploadCenter.tsx` — scope banner, blocker, picker, write through `setSource(reconId, …)`.
- `src/pages/ReconciliationManager.tsx` — show staged chips; "Add data" unchanged (already passes `reconId`).
- `src/pages/Reconciliations.tsx` — row dropdown's "Upload data" calls `select(r.id)` and navigates with `?reconId=`.
- `src/pages/ReconciliationEngine.tsx` — read from per-recon slot; header shows active recon.
- `src/pages/Workspace.tsx` — no logic change; URL already carries `reconId`.
- `src/components/recon/NewReconciliationDialog.tsx` — after create, call `select(item.id)` so the new reconciliation is immediately the scoped one (small tweak).

## UX flow after the change

```text
Sidebar → Data Upload
  └─ no reconciliation chosen?  →  [Pick a reconciliation ▾] [+ New]
                                   (dropzone disabled)
  └─ chosen / coming from Manager → banner:
        "Uploading into: AR – Top 50 customers (REC-2611-001) [Change]"
        dropzone + mapping + Stage Source A/B all write to that reconciliation's slot.
```
