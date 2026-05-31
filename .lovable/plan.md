# Fix Issue List from Issue_1.docx

Seven defects, grouped by root cause. All are frontend-only.

---

## P1 — Close Overview tab is empty (Issue 1)

`src/pages/Dashboard.tsx` is gated by `useDemoMode()`; real users only see an EmptyState. Replace the empty state with a real-data view driven by `useReconciliations()`:

- Compute `stats` (total, complete, exceptions, matched, totalTx, blocked, breached, pctComplete, autoMatchRate) from the live `items` array instead of the mock `reconciliations` import.
- Compute `byEntity` rollup from organisations / the recon list's distinct `entity` values, falling back to the active org name when entity is the org UUID (same pattern already used in `buildException.ts`).
- Keep the existing KPI cards, ClosePredictionCard, LiveActivityStream and CfoBoardPanel; pass them the live data. Hide demo-only panels (e.g. AI insights from `mock/data`) for non-demo users instead of rendering the whole page as empty.
- If the user truly has zero reconciliations, keep a smaller empty state inline (not a whole-page replacement).

## P1 — Rule Engine blank and can't create (Issue 2)

`src/pages/RuleEngine.tsx` short-circuits to `<EmptyState/>` for any non-demo user (lines 107–117), which is why "New Rule" is unreachable.

- Remove the `isDemo` short-circuit. The page already runs off `useMatchRules` (a zustand store), so non-demo users can create/edit/delete rules.
- Keep the empty-list affordance: when `rules.length === 0`, render the page header + an inline EmptyState inside the list area with a "Create your first rule" button that opens the existing `RuleDialog`. The four AI panels (AiAssistPanel, ExecutionPanel, SimulationPanel, RuleHealthPanel) stay visible.

## P1 — Audit Trail shows demo data (Issue 3)

`src/pages/AuditTrail.tsx` merges `mockAudit` (from `useExceptions`) with live `audit_events`. For real orgs the mock rows are leaking in.

- Only include `mockAudit` when `useDemoMode()` is true. For real users, render `liveRows` exclusively (scoped to `activeOrg.id`, which the query already does).
- Update the empty-state copy so a brand-new org sees "No audit events yet" instead of demo rows.

## P2 — Suggested journal entry Dr/Cr always shows FX Loss / IC Payable (Issue 4)

`src/pages/Exceptions.tsx` lines 414–415 hard-code:

```
Dr  FX Loss
  Cr  IC Payable
```

- Derive the Dr/Cr accounts from `active.rootCause`:
  - `fx_revaluation` → Dr FX Loss / Cr IC Payable
  - `amount_variance` → Dr Variance Suspense / Cr Counterparty
  - `timing` → Dr Accrual / Cr Counterparty
  - `missing_entry` → Dr Suspense / Cr Counterparty
  - `duplicate` → Dr Counterparty / Cr Suspense (reversing entry)
  - `reference_mismatch` → Dr Suspense / Cr Counterparty
- Use `active.entity` (already resolved to a friendly name) as the counterparty label where possible (e.g. "Cr Receivable — {entity}").
- Keep amount + currency using the existing `fmtCurrency(active.impact, active.currency)`.

## P2 — Refresh wipes Matching Dashboard & Exceptions stats (Issues 5, 6, 7, 8)

`src/lib/stores/engineStats.ts` is an in-memory zustand store, so a hard refresh empties both `byRecon` (KPI counts) and `resultsByRecon` (match/unmatched rows). The Workspace KPI bar and the rejected-match → exception pipeline then read zeros.

- Wrap the store in `persist` (using the project's existing `persistStorage` helper) with key `engine-stats-v1`, persisting both `byRecon` and `resultsByRecon`.
- Cap each persisted recon's `matches`/`unmatchedA`/`unmatchedB` at a reasonable size (e.g. 2 000 rows each) so localStorage doesn't blow up; if the cap is hit, mark `hasResults: true` and reload from the DB run on next mount.
- In `ReconciliationEngine.tsx`, on mount, if `resultsByRecon[activeReconId]` is present, re-hydrate the local `matches`/`unmatched` state from it before kicking off any new run — this already partially works for `byRecon`; extend it to `resultsByRecon`.
- In `Exceptions.tsx`, ensure rejected-match exceptions are regenerated from the persisted matches on mount (call the existing `buildExceptionFromMatch` for any `status === "rejected"` match) so issue 7/8 stop losing the exception row after a tab change or refresh.

## P2 — Reco status reverts to "Not started" after rejection (Issue 9)

`src/lib/stores/reconciliations.ts` `applyRunResult` (lines 386–394) computes status purely from `matched`/`total`:

```
matched === 0 → not_started
matched < total → in_progress
else → review
```

After a user rejects the only accepted match, `matched` drops to 0 and the reco snaps back to `not_started`, losing the "In Review" state.

- Change the status derivation to never downgrade past `review` once the recon has entered review/approval. Concretely:
  - If `result.status` is provided, honour it.
  - Else if the current `r.status` is one of `review`, `blocked`, or `complete`, keep it.
  - Else apply the existing `matched`/`total` rule.
- Also when `ReconciliationEngine.reject()` runs, explicitly call `setStatus(reconId, "review")` so a rejection always parks the recon in review (matches the user's expectation from issue 11).

---

## Files touched

- `src/pages/Dashboard.tsx` — live data, drop hard demo gate.
- `src/pages/RuleEngine.tsx` — drop demo gate, inline empty state.
- `src/pages/AuditTrail.tsx` — demo-only mock rows.
- `src/pages/Exceptions.tsx` — root-cause-driven Dr/Cr accounts; rehydrate exceptions from persisted matches on mount.
- `src/lib/stores/engineStats.ts` — add `persist` + size caps.
- `src/pages/ReconciliationEngine.tsx` — rehydrate `matches`/`unmatched` from persisted store; force `setStatus("review")` on reject.
- `src/lib/stores/reconciliations.ts` — don't downgrade status below `review` in `applyRunResult`.

## Out of scope

- Issues 10 & 11 in the doc are observations confirming current correct behaviour (only Issue 9's "rejected → Not started" is broken). No change needed for those.
- No backend / schema changes; all fixes are client-side.
