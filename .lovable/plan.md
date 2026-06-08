## Goal
Address the 11 issues from the screenshot/docx around Reconciliation Manager filtering, Playback, Matching/Exception/Close visibility for old recons, period sync, SLA/Last-run staleness, and Recon ID prefix.

## Changes by file

### 1. `src/pages/ReconciliationManager.tsx` — Issues #1, #2, #9, #10
- Add two filter dropdowns to the list header (next to the search box):
  - **Period** (built from `periodLOV()` + all periods present in items, plus `All`).
  - **Entity** (built from `entities` + `userOrgs` + distinct entities present in items, plus `All`).
- Apply both filters in the `filtered` memo (in addition to text search).
- Auto-select first item in the *filtered* result when current selection is out of scope.
- **SLA fresh value (#9)**: compute `displayHoursToSla = slaHours - hoursSinceLastUpdate(updated_at | created_at)` for the badge, instead of showing the stored static value. Add a helper `liveHoursToSla(r)` in the same file.
- **Last run fresh (#10)**: render `lastRun` via a `formatRelative(lastRunAt)` helper (uses `updated_at` from DB when `lastRun` is `"just now"` or `"—"`); for legacy string values keep the string but stop hard-coding "just now" when nothing actually ran.

### 2. `src/lib/stores/reconciliations.ts` — Issues #10, #11
- **Recon ID from period (#11)**: change `nextDisplayId(items, period?)` to derive `yymm` from the recon's `period` (e.g. `May-26` → `2605`) when provided, falling back to current month. Call sites: `create` passes `input.period`, `closeAndRollover` passes `nextPeriod(cur.period)`.
- Persist `lastRunAt` (ISO timestamp) alongside `lastRun`. Add column-less store field (kept in JSON; DB column already has `last_run` text — we'll write ISO into it and format on read). Update `applyRunResult` and `closeAndRollover` to set `lastRunAt = new Date().toISOString()` and `lastRun` to that ISO; UI formats relative.
- When `update()` changes `period`, recompute the display id prefix only for *new* recons (don't rewrite existing ids — note this in code, but expose a helper `regenerateIdForPeriod` used only by `create`).

### 3. `src/pages/Dashboard.tsx` (Close Overview) — Issues #7, #8
- Add a Period selector in the page header (already shows `currentPeriod` in eyebrow). State `selectedPeriod`, defaulting to `orgExtras?.closePeriodEnd`-derived period or `currentPeriod`.
- Use `selectedPeriod` in the eyebrow (`· {selectedPeriod}`) instead of hard-coded `currentPeriod`.
- Filter `reconciliations` (live branch) by `r.period === selectedPeriod` before computing `stats`, `byEntity`, `financialBuckets`, and the empty-state check — so old-period recons appear when selected (#7) and the header/data stay in sync (#8).

### 4. `src/pages/Workspace.tsx` (Matching Dashboard + Exceptions tabs) — Issues #5, #6
- The KPI bar already reads from `selectedRecon` — but for old recons with no `engineStats` and no scoped exceptions, KPIs render zero. Change the fallback chain to always prefer `selectedRecon` values (`matched`, `total`, `exceptions`) over `engineStats` when `engineStats` is undefined, and surface `selectedRecon` even when no live matches exist.
- In the `Exceptions` embedded view, pass `reconId={selectedReconId}` via search param so the exceptions list shows historical exception rows for the selected (old) recon. Add a small banner "Showing data for {recon.id} · {recon.period}" so the user knows what scope they're in.
- Ensure the matching engine page loads stored matches for the selected recon (not only freshly-run ones) — adjust the data-fetch in `ReconciliationEngine.tsx` to query `matches` by `reconciliation_id` on mount when none are in memory.

### 5. `src/components/recon/PlaybackTheater.tsx` + `src/lib/recon/playback.ts` — Issues #3, #4
- **Layout fix (#4)**: the modal uses `grid grid-cols-12` with the left stats column hidden on small screens (`lg:col-span-3`). Change to `md:col-span-3` and add `min-w-0` so the left panel is visible on the current viewport.
- **Wrong info for old recos (#3)**: `buildPlaybackEvents` always slices `sampleMatches.slice(0,6)` for *any* recon. Replace with a per-recon fetch: in `PlaybackTheater`, when `run.dbId` exists, call a new helper `loadRunMatches(run)` that queries `supabase.from("matches").select(...).eq("reconciliation_id", run.dbId).limit(6)` and feeds the result into `buildPlaybackEvents(run, matchesForRun)`. Fall back to `sampleMatches` only in demo mode.
- Update the header to show `run.period` next to `run.id` so it is obvious which run is being played back.

## Out of scope
- No DB migrations (we keep `last_run` as text and store ISO into it).
- No new tables.
- No backend function changes beyond the existing `matches` query the engine already uses.

## Validation
- Create two recons in different periods (May-26, Jun-26), verify list filter shows each independently.
- Select an old recon → Matching tab shows its matched/exceptions, Exceptions tab shows its rows, Close Overview reflects selected period.
- Run reconciliation → `Last run` shows "just now" then ticks to "5m ago", SLA decreases over time.
- Create a recon with period `May-26` → ID starts with `REC-2605-`.
- Open Playback on an old recon → events reference that recon's matches, left stats column visible.
