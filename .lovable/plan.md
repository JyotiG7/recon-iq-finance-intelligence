
# Resolve QA findings — Reconciliation Manager, Playback, Rollover, Rule Engine

Addresses every row in the attached sheet. Grouped by area; each item maps 1:1 to a sheet line.

## 1. Period-specific recons visible everywhere (P1)
Manager already filters by period, but the **Reconciliation Engine** sidebar (`/engine`) and the **Reconciliations** table page do not. Add a period selector (defaulting to the org's active close period from `orgMetadata`) to both, so switching periods scopes the visible recons.

## 2. Entity-specific recons visible everywhere (P1)
Same pattern: add an entity dropdown to the Engine sidebar and Reconciliations table, sharing the `entityOptions` builder from `ReconciliationManager`. Persist the choice in `useReconciliations` store (`periodFilter`, `entityFilter`) so it survives navigation.

## 3. Playback page layout fix (P1)
`PlaybackTheater` uses `grid-cols-12` with `col-span-3/6/3` on `lg`; below `lg` the inspector wraps under the stage and the stats column collapses awkwardly, and the transport bar overflows on narrow viewports. Fixes:
- Make the inspector a right-side `Sheet` on `<lg` so the stage gets full width.
- Add `min-h-0` to flex children so the event log scrolls inside the parent instead of pushing the transport bar off-screen.
- Wrap transport controls in `flex-wrap` and shrink the scrubber on small widths.

## 4. Freeze closed recons (P1)
When `status === "complete"`, the Manager detail must block all mutating actions:
- Disable **Add data**, **Edit details**, **Rename**, **Delete**, **Open in engine → Run**, and the period dropdown.
- In `useReconciliations.update/rename/remove/applyRunResult`, short-circuit with a toast "Period closed — reopen to modify" if the target is `complete`.
- Upload dropzone in Workspace rejects files for closed recons.
- Engine "Run matching" button hidden/disabled for closed recons.

## 5. Rollover name suffix (P2)
In `closeAndRollover`, set the new recon's `name` to `${baseName} — ${nextPeriod}` (e.g. `AR ↔ Invoices QA Sample — Jul 2026`), stripping any prior ` — Mon YYYY` suffix from the source name so repeated rollovers don't stack suffixes.

## 6. Approval required for rollover (P1)
Add an approval gate in the rollover dialog:
- Dialog shows current approver (from `useRole`) and requires a Controller/CFO role (reuse `isApprover` from `approvals.ts`).
- Non-approvers see "Request approval" → creates a `rollover_approval` request stored in the existing approvals store keyed by `recon:${id}:rollover`.
- Approvers see "Approve & roll over" which calls `closeAndRollover` and writes an `audit_events` row `reconciliation.rollover_approved` with approver identity, comment, prior period, new period.

## 7. Carry unmatched + exceptions into new period, feed rule engine (P1)
Today `closeAndRollover` only copies counts. Extend it to:
- Snapshot the source recon's persisted `matches`/`unmatched`/`exceptions_v2` (from `useEngineStats` + DB) and seed them on the new recon as `status='carried_forward'` transactions on Source A.
- New recon's `useEngineStats` entry pre-populates `sourceA` with carried items so `runRuleEngine` evaluates them against current rules on first run.
- Tag carried items with `carriedFrom: <prevReconId>` so Playback/Exceptions can show provenance.

## 8. Rule engine — user-created rule not firing (P1)
Root cause: `runRuleEngine` is called only inside `ExecutionPanel` (RuleEngine page) sandbox; the actual Workspace "Run AI auto-match" path uses `lib/recon/match.ts` which ignores `useMatchRules`. Fix:
- In Workspace run handler, fetch `useMatchRules.getState().rules.filter(r => r.enabled)` and pass them to a new combined runner that executes user rules first (via `runRuleEngine`), then falls back to the built-in matcher for unmatched rows.
- After a run, write back `hits` counts onto each rule so the Rule Engine page reflects usage.
- Add a clear empty-state diagnostic on the rule card: "0 matches — check scope/entity/amount tolerance" with a one-click "Simulate against current dataset" link to `SimulationPanel` pre-filled with the rule.

## 9. Document the approval process for a reconciliation (clarification, no P1 code change)
Add an info panel in the Manager detail and a `/docs#approvals` anchor that explains:
- Roles: Analyst/Manager can mark **Reviewed**; Controller/CFO can **Approve/Reject**; CFO can **Reopen**.
- States: `pending → reviewed → approved/rejected`, with `rollover` requiring approver role.
- Every action writes an audit event and is visible in the per-match Approval panel and the per-recon audit log.
- Rollover inherits the same actor model.

## Technical notes
- New filter state lives in `useReconciliations` to share across pages.
- Freeze guard: single helper `isFrozen(recon)` reused by store mutators + UI disabled states.
- Rollover suffix uses existing `nextPeriod()` from `orgMetadata`.
- Approval gate reuses `useApprovals` store with a new entity kind `recon-rollover` (no new store).
- Carry-forward seeds via existing `useEngineStats.setResults` and a new `seedTransactions(reconId, txs)` method.
- Rule wiring: small adapter in `lib/recon/match.ts` that delegates to `runRuleEngine` when `useMatchRules` has enabled rules, returning a merged `MatchResult[]`.
- No schema migration required; carry-forward txs stored client-side in `engineStats` IDB (matches current pattern).

## Out of scope
- Backend persistence of carry-forward transactions (still client-side until the recon DB migration adds a `transactions` table is widened).
- Multi-step approval workflow beyond single approver (existing 2/3-level hierarchy fields are stored but not enforced — flagged for a follow-up).
