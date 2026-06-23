## Plan

1. **Centralize match amount math**
   - Add a small shared helper for match amount sums, variance, delta, and percent.
   - Use absolute-side totals for reconciliation match factors so `-2,123` vs `2,123` is treated as `0` delta.

2. **Fix the visible amount chip path**
   - Update `MatchFactors` to use the shared helper and format near-zero/rounded deltas as `Exact`, preventing stale `Δ 200.0%` display.
   - Update the detail text in the “Why?” panel to use the same calculation.

3. **Make the one-click recalculation actually refresh persisted rows**
   - Update `Recalculate match factors` so it recomputes variance with the shared helper, updates React state, updates the per-reconciliation persisted engine results store immediately, and syncs reconciliation KPIs.
   - This ensures existing rows in the current period refresh without needing to rerun AI auto-match.

4. **Clean up related amount filtering/display math**
   - Where match row amount totals are used for filtering, switch to magnitude totals so negative Source A values do not break min/max filters.
   - Leave the Source A/Source B displayed transaction totals signed, as shown in the screenshot.

5. **Add regression coverage**
   - Add/update tests for the exact screenshot case: `Source A -2123` and `Source B 2123` must show amount factor `Exact` and variance `0` after recalculation.