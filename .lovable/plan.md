Plan:

1. Update the rule-pass match output so Net Amount / Dr-vs-Cr rule matches use magnitude-based variance:
   - For opposite-signed equal amounts like `-2323.00` vs `2323.00`, store `variance: 0` instead of raw `a.amount - b.amount`.
   - Preserve normal signed variance only where the rule is truly sign-sensitive.

2. Fix rule explanation traces so the detailed “Amount tolerance / Amount closeness” evidence also compares Net Amount magnitudes for `net_amount` and `dr_vs_cr` rules:
   - Display `Δ $0.00` for `-2323.00` vs `2323.00`.
   - Avoid the misleading 200% / raw signed-difference interpretation in expanded rule details.

3. Add/extend unit tests to cover the remaining path:
   - A rule-engine Net Amount match with Source A negative and Source B positive should produce zero effective amount delta.
   - The existing exact/fuzzy UI factor tests remain covered.

4. Verify the targeted reconciliation tests pass after the change.