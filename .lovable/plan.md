## Goal

Extend the existing **Syncing… / Synced** indicator next to "Expand all / Collapse all" so it also shows the **last successful sync time** and surfaces a clear **error state with a Retry button** when the upsert to `user_ui_prefs` fails.

## Scope

Single-file change: `src/pages/Organizations.tsx`. No DB / migration / schema changes. No new components — keep the indicator inline beside the existing toggle.

## State changes

Add to the component:

- `syncStatus: "idle" | "saving" | "error"` (extend the existing union from `"idle" | "saving"`).
- `lastSyncedAt: Date | null` — set on every successful upsert.
- `syncError: string | null` — last error message (for tooltip / aria-label).

## Sync effect refactor

Currently the debounced effect is anonymous and only sets `idle` in `finally`. Refactor to:

1. Pull the upsert into a stable `flushPrefs(arr, sig)` callback.
2. On success → `setSyncStatus("idle")`, `setLastSyncedAt(new Date())`, `setSyncError(null)`, update `lastWrittenSigRef`.
3. On failure → `setSyncStatus("error")`, `setSyncError(err.message)`. Do **not** update `lastWrittenSigRef` so the same change will be retried next time. Local state stays unchanged (optimistic UI preserved).
4. `Retry` button calls `flushPrefs` again with the current `collapsed` set.

## Indicator UI (inline, beside Expand/Collapse all)

Three visual states using existing tokens (no new colors):

- **saving** → `Loader2` spinner + "Syncing…" in `text-muted-foreground`.
- **idle**   → `Check` in `text-success` + "Synced <relative time>" (e.g. "Synced just now", "Synced 2m ago"). Tooltip on hover shows full timestamp.
- **error**  → `AlertCircle` in `text-danger` + "Sync failed" + small **Retry** button (`variant="ghost"`, `size="sm"`, `RotateCcw` icon). Tooltip / `title` shows `syncError`.

Relative time helper: tiny inline `formatRelative(date)` returning "just now" / "Xs ago" / "Xm ago" / "Xh ago" / `toLocaleTimeString()` fallback. Re-render every 30s via a `setInterval` while mounted so the label stays fresh.

## Edge cases

- Initial load (no successful write yet) → render "Not yet synced" in muted tone, no error.
- Realtime echo of remote write from another tab → also update `lastSyncedAt` so the user sees fresh sync time even if this tab didn't initiate the change.
- Retry while a debounced save is already pending → cancel the timeout and flush immediately.
- User signs out / changes → reset `lastSyncedAt`, `syncError`, `syncStatus`.

## Out of scope

- Persisting `lastSyncedAt` itself (the table already has `updated_at`; we'd display the column value, but reading it back adds a round-trip — keep local for now).
- Exponential backoff / auto-retry.
- Toast notifications (the inline indicator already surfaces failure non-intrusively).
- Applying the same pattern to other persisted prefs (none exist yet).

## Verification

1. Toggle a node → indicator goes Syncing → Synced just now.
2. Wait 30s → label updates to "Synced 1m ago".
3. Simulate failure (e.g. temporarily go offline, or `throw` inside `flushPrefs`) → indicator shows red "Sync failed" with Retry; clicking Retry returns to Syncing → Synced.
4. Open a second tab, toggle there → first tab's "Synced …" timestamp refreshes via the realtime echo.
