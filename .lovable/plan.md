## Goal

Lock in the currency precedence rule — **staged file → reconciliation currency → organization currency** — with automated tests so the INR-recon-over-EUR-org regression cannot reappear silently.

## Where the rule lives today

- `src/lib/recon/currency.ts` → `resolveCurrency()` returns `reconDefault || orgDefault || fallback` when no row carries a currency.
- `src/pages/ReconciliationEngine.tsx` →
  - Line ~89: computes `reconCurrency` via `resolveCurrency` for the whole page (KPIs, tables, breakdown chart).
  - Line ~299 `buildExceptionFromMatch`: stamps `currency: reconCurrency` on each `ExceptionItem` pushed into the exceptions store.

Existing `src/lib/recon/currency.test.ts` covers the pure helper. There is no test guarding the engine→exceptions wiring, which is exactly where the bug kept reappearing.

## Plan

### 1. Strengthen `currency.test.ts` (pure helper regression)

Add an explicit, named regression case so the intent is unmissable in diffs:

- `"regression: recon INR must override org EUR when no staged currency"` → `resolveCurrency({ sourceA: ds(), sourceB: ds(), orgDefault: "EUR", reconDefault: "INR" })` → `"INR"`.
- `"regression: staged EUR still wins over recon INR and org USD"` → confirms staged data is still top priority (so a future "fix" doesn't over-rotate).
- `"regression: org EUR only used when neither staged nor recon currency present"` → `orgDefault: "EUR"` alone → `"EUR"`.

### 2. Extract the exception-currency wiring into a pure helper

Move `buildExceptionFromMatch` out of `ReconciliationEngine.tsx` into a new pure module so it is testable without rendering the page.

- New file: `src/lib/recon/buildException.ts`
  - Export `buildExceptionFromMatch(input: { match: MatchRow; reconCurrency: string; reconItem; org; activeReconId; roleLabel })` returning `ExceptionItem`.
  - Logic copied verbatim — no behavior change.
- Update `ReconciliationEngine.tsx` to import and call the helper (thin wrapper preserving the current closure values).

### 3. Add `src/lib/recon/buildException.test.ts` (engine→exception regression)

Cover the exact scenario the user reported:

- Given a `MatchRow` with two transactions, `reconItem.currency = "INR"`, `org.defaultCurrency = "EUR"`, no staged currency on the rows → `buildExceptionFromMatch(...)` returns `currency: "INR"`.
- Given staged rows that carry `"USD"`, recon `"INR"`, org `"EUR"` → exception currency is `"USD"` (staged wins). This catches a future regression in the opposite direction.
- Entity-name regression: when `reconItem.entity === org.id`, exception's `entity` resolves to `org.name`, not the UUID. (Pairs with prior fix from earlier in the thread.)

### 4. Run vitest

Run the existing test command (`bunx vitest run`) to confirm all currency + exception tests pass and no other suites regress.

## Out of scope

- No UI changes, no styling changes, no edge-function changes.
- No change to `resolveCurrency` precedence — it's already correct; the tests just lock it down.

## Files touched

- edit `src/lib/recon/currency.test.ts` (add regression cases)
- add `src/lib/recon/buildException.ts` (extract pure helper)
- edit `src/pages/ReconciliationEngine.tsx` (call extracted helper)
- add `src/lib/recon/buildException.test.ts` (new regression suite)
