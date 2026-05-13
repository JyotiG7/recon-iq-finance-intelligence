## Goal

Cut exception noise. Auto-classify each exception into one of four categories, let users define suppression rules (e.g. bank charges below a threshold), and split the workspace into "Impact on reconciliation" vs "Non-impact items" so reviewers can focus on what matters.

## Scope

Frontend-only. Classification + suppression are deterministic rules over existing mock `ExceptionItem` data, persisted client-side via Zustand (existing pattern). No DB / edge-function changes.

## New concepts

**Categories** — added as a derived field on each exception:

```text
timing            Timing difference        non-impact (auto-clears next period)
permanent         Permanent difference     impact (must be booked)
policy_accepted   Policy-accepted variance non-impact (within tolerance)
investigation     Investigation required   impact (default)
```

**Auto-classification rules** (run pure-function over each `ExceptionItem`):

```text
rootCause === "timing"             → timing
rootCause === "fx_revaluation"     → permanent
abs(impact) <= policyTolerance and rootCause in
  {amount_variance, reference_mismatch}  → policy_accepted
matches a user suppression rule    → policy_accepted (and suppressed)
otherwise                          → investigation
```

`policyTolerance` default = $50; user-editable in the new Rules dialog.

**Suppression rules** (user-managed list, persisted via Zustand `persist`):

```text
{
  id, name, enabled,
  field:    "title" | "rootCause" | "impact" | "category",
  op:       "contains" | "equals" | "lt" | "gt" | "lte" | "gte",
  value:    string | number,
  action:   "suppress" | "policy_accepted",
}
```

Seed examples (off by default so users see them and can flip on):
- "Bank charges < $50" → `title contains "bank charge" AND impact lt 50` → suppress
- "FX rounding < $25" → `rootCause equals fx_revaluation AND impact lte 25` → policy_accepted

## Files to add

1. `src/lib/exceptions/classify.ts`
   - `ExceptionCategory` union and `CATEGORY_META` (label, tone, isImpact, description).
   - `classify(exception, rules, policyTolerance) → { category, isImpact, isSuppressed, matchedRule? }`.
   - `applyClassification(items, rules, tolerance)` returns enriched array.

2. `src/lib/stores/exceptionRules.ts`
   - Zustand store with `persist`: `policyTolerance`, `rules[]`, `add/update/remove/toggle` actions, plus a `defaultRules` seed.

3. `src/components/exceptions/CategoryBadge.tsx`
   - Small pill with icon + tone matching `CATEGORY_META`. Used in list rows and detail header.

4. `src/components/exceptions/ImpactSplit.tsx`
   - Two-column summary at the top of the workspace: "Impact on reconciliation" (count + Σ impact) vs "Non-impact items" (count + Σ impact suppressed). Each side clickable to filter the list.

5. `src/components/exceptions/SuppressionRulesDialog.tsx`
   - Dialog (shadcn `Dialog`) listing existing rules with enable/disable switches, edit/delete, and an inline form to add a new rule (field/op/value/action). Shows live preview count: "N exceptions would be suppressed".
   - Tolerance input ("Policy variance tolerance: $___") at the top.

## Files to change

6. `src/pages/Exceptions.tsx`
   - Read rules + tolerance from `useExceptionRules`; derive `enriched = applyClassification(items, rules, tolerance)` once with `useMemo`.
   - Replace the existing 3-state filter (`all / open / mine`) with a category tab strip: `All · Investigation · Timing · Permanent · Policy-accepted` plus a `View: Impact only / Non-impact / Both` toggle (defaults to Impact only — that is the noise-reduction win).
   - Render `<ImpactSplit />` above the list/detail grid.
   - Add a new header action: `Suppression rules` button that opens `<SuppressionRulesDialog />`.
   - In the list rows, show `<CategoryBadge />` next to `<PriorityBadge />`. Suppressed items render at 60% opacity with a "Suppressed by rule X" tooltip.
   - In the detail header, show category + (if suppressed) a banner "Suppressed by rule '…' — Re-classify".
   - Add a "Reclassify" inline action that lets the user override category for a single exception (stored in the store as `manualCategoryOverrides: Record<id, category>`).

7. `src/lib/stores/exceptions.ts`
   - Add `manualCategoryOverrides: Record<string, ExceptionCategory>` and `setCategoryOverride(id, category | null)`.
   - Audit-log overrides (`category` action) so the existing audit trail captures noise decisions.

## Default behavior (out of the box)

- Tolerance: $50.
- Rules seed: two sample rules, both **enabled** so the demo immediately shows the impact-vs-non-impact split working.
- Default view: "Impact only" tab. A counter chip on "Non-impact" reveals what was hidden.

## Out of scope

- No backend / edge changes; rules live in client storage only for now.
- No changes to the reconciliation engine or matching tabs.
- No new exception severity levels — priority stays as-is.
- No bulk-resolve flow (existing approve/resolve actions remain).

## QA checklist

- Each exception shows a category badge; counts in `<ImpactSplit />` add up to total exceptions.
- Toggling a seed suppression rule moves items between Impact and Non-impact in real time.
- Adding a custom rule (e.g. `title contains "rounding" AND impact lt 10`) updates counts and grays out matching rows.
- Switching the view toggle to "Both" reveals suppressed rows; "Non-impact" shows only those.
- Manually re-classifying an exception persists across reloads and is visible in audit.
- Existing list/graph view, drill-down chips, comments, and approval flow continue to work.
