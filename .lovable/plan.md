## Problem

Row 1 (Source A `-2,123` vs Source B `2,123`) should be a 100% exact Net Amount match, but the UI chip shows **Amount: Δ 200.0%** and the variance column shows **-₹4,246**.

Root cause: `deriveFactors()` in `src/components/recon/MatchFactors.tsx` (lines 44–49) sums the raw signed amounts:

```ts
const aSum = m.aSide.reduce((s, t) => s + t.amount, 0);    // -2123
const bSum = m.bSide.reduce((s, t) => s + t.amount, 0);    //  2123
const amtDelta = Math.abs(aSum - bSum);                    //  4246
const denom = Math.max(Math.abs(aSum), Math.abs(bSum));    //  2123
const amtPct = (amtDelta / denom) * 100;                   //  200%
```

This contradicts the sign-agnostic logic already applied in `match.ts` and `similarity.amountCloseness`, where `-2323` and `+2323` are treated as equal Net Amount. The display layer was missed in the earlier fix.

The lingering `-₹4,246` in the **Variance** column on existing rows is residual data from a match generated before the matcher fix; re-running AI auto-match regenerates it as `0`. No code change needed there beyond confirming `match.ts` (already sign-agnostic at lines 152 and 236).

## Fix

In `src/components/recon/MatchFactors.tsx` `deriveFactors()`:

1. Sum absolute values for both sides so opposite signs cancel out as intended:
   ```ts
   const aSum = m.aSide.reduce((s, t) => s + Math.abs(t.amount), 0);
   const bSum = m.bSide.reduce((s, t) => s + Math.abs(t.amount), 0);
   ```
2. Keep `amountCloseness(aSum, bSum)` — already correct on absolute sums.
3. The "Exact" short label and `Δ %` calculation then naturally render `Exact` for `-2123` vs `+2123`.

## Verification

1. Extend `src/lib/recon/match.test.ts` with a `deriveFactors` test:
   - Build a `MatchRow` whose `aSide` has `amount: -2323` and `bSide` has `amount: 2323`.
   - Assert the `amount` factor has `short === "Exact"`, `score === 1`, `tone === "success"`.
2. Run `bunx vitest run src/lib/recon/match.test.ts`.
3. In the preview, re-run AI auto-match on Supplier Reco-ABC and confirm Row 1 chip shows `Amount: Exact` with green tone and Variance `0.00`.

## Files touched

- `src/components/recon/MatchFactors.tsx` — 2-line edit in `deriveFactors`.
- `src/lib/recon/match.test.ts` — add one test for sign-agnostic `deriveFactors`.
