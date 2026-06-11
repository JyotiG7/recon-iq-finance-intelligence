## Goal

Two related improvements to the reconciliation pipeline:

1. **User rules → Workspace runMatch**: Currently `runMatch` (`src/lib/recon/match.ts`) uses only the built-in exact/many/fuzzy passes and ignores rules created in the Rule Engine page. Wire `useMatchRules` into the Workspace execution path via `runRuleEngine`.
2. **Carry-forward on rollover**: `closeAndRollover` (`src/lib/stores/reconciliations.ts`) only copies counts. Open unmatched rows and unresolved exceptions from the closing recon are not seeded as engine inputs for the new period.

---

## Part 1 — Wire user rules into runMatch

### `src/lib/recon/match.ts`

- Extend `RunMatchOptions`:
  ```
  rules?: MatchRule[];                         // enabled user rules
  entityOf?: (tx) => string | undefined;       // for entity scoring
  onRuleHits?: (hits: Record<string, number>) => void;
  ```
- New first pass inside `runMatch`, before the existing exact pass:
  1. If `opts.rules?.length`, convert `sourceA.rows` / `sourceB.rows` (`ParsedTxn`) to `Transaction` via existing `toTxn` helper.
  2. Call `runRuleEngine(opts.rules, txA, txB, { entityOf: opts.entityOf })`.
  3. For each `ExecResult` with `b != null`:
     - Look up the original `ParsedTxn` pair by id, mark both ids in `usedA` / `usedB`.
     - Push a `MatchRow` via `buildMatch` with `type` derived from `ruleType` (exact→`exact`, aggregation→`many_to_many`, everything else→`fuzzy`), `confidence` from the engine, reasoning/features sourced from the engine `trace` (signals → features, top reasons → reasoning lines), and a new `ruleId`/`ruleName` annotation on the row.
  4. Aggregate per-rule hits and invoke `opts.onRuleHits` once with the totals.
- Built-in exact/many/fuzzy passes then run on whatever ids remain in `usedA`/`usedB` — no behavior change for users without rules.

### `src/lib/types.ts` (MatchRow)

- Add optional `ruleId?: string` and `ruleName?: string` so the engine UI can show "Matched by rule X" without breaking existing rows.

### `src/pages/ReconciliationEngine.tsx`

- Read `enabledRules = useMatchRules((s) => s.rules.filter(r => r.enabled))`.
- Pass `{ rules: enabledRules, onRuleHits, onPhase }` into `runMatch`.
- `onRuleHits` calls a new `useMatchRules` action `bumpHits(hits: Record<string, number>)` so per-rule `hits` counters update after each Workspace run (same store the Rule Engine page reads).

### `src/lib/stores/matchRules.ts`

- Add `bumpHits(hits)` action: increment `hits` on each referenced rule, set `updatedAt`. No DB write needed (rules already client-side store).

### Display

- `MatchEvidence` / `ReconciliationEngine` row rendering: if `match.ruleName` is set, prepend `Matched by "<name>"` to the reasoning list (small change, single line in the renderer).

---

## Part 2 — Carry-forward of unmatched & exceptions during rollover

### `src/lib/stores/reconciliations.ts` (`closeAndRollover`)

1. Before creating the next-period clone, read prior engine output from `useEngineStats.getState().resultsByRecon[cur.id]`:
   - `unmatchedA`, `unmatchedB` → carried as the new recon's seed engine inputs.
2. Read prior open exceptions from `useExceptions.getState().items.filter(e => e.reconciliationId === cur.id && e.status !== "resolved" && e.status !== "dismissed")` (tag field already on items; we'll set it where missing).
3. After inserting the new `StoredRecon`, call:
   - `useEngineStats.getState().setResults(newId, { matches: [], unmatchedA: carriedA, unmatchedB: carriedB, hasResults: carriedA.length + carriedB.length > 0 })`
   - `useEngineStats.getState().set(newId, { total: carriedA.length + carriedB.length, matched: 0, pendingReview: 0, exceptions: openExceptions.length, hasResults: ... })`
   - For each open exception, call `useExceptions.getState().upsertItem({ ...exc, id: <newId>-<seq>, reconciliationId: newId, status: "carried_forward", carriedFrom: { reconId: cur.id, period: cur.period } })`.
4. Audit event `reconciliation.carried_forward` with `{ unmatched_a, unmatched_b, exceptions }` counts.

### `src/lib/types.ts`

- Add `"carried_forward"` to `ExceptionStatus` union if not already present.
- Add optional `carriedFrom?: { reconId: string; period: string }` on `ExceptionItem`.

### UI surfacing

- `ReconciliationEngine` already reads `engineStats.resultsByRecon` to render unmatched lists, so carried rows show up automatically with no further UI work — they appear as the starting unmatched pool, and "Run AI auto-match" re-evaluates them (now also against user rules from Part 1).
- Exceptions list filters already key off `reconciliationId`; carried items display with a "Carried from <prev period>" badge added in `ExceptionsList` (one-line addition).

---

## Out of scope

- DB persistence of `matches` / `unmatched` rows (still IndexedDB-only). The carry-forward is client-side state, matching the existing engine-stats persistence model.
- Rule-engine rewrites of subset-sum/aggregation logic (current `runRuleEngine` handles `aggregation` as a 1:1 pair; deeper grouping stays with built-in many-to-many pass).
- Approval gating, freeze guards, period filters — already implemented in the prior turn.

## Files touched

- `src/lib/recon/match.ts` — rule pre-pass
- `src/lib/types.ts` — `ruleId/ruleName` on MatchRow, `carried_forward` status, `carriedFrom`
- `src/pages/ReconciliationEngine.tsx` — pass rules + handle hits
- `src/lib/stores/matchRules.ts` — `bumpHits` action
- `src/lib/stores/reconciliations.ts` — carry-forward in `closeAndRollover`
- `src/components/recon/MatchEvidence.tsx` (or equivalent reasoning renderer) — show rule name
- `src/components/recon/ExceptionsList.tsx` — "Carried from" badge
