## Goal

Make every AI match decision auditable and explainable in the Reconciliation Engine table and drawer, with consistent confidence color-coding (green/yellow/red), clear cardinality (1:1, 1:many, many:many), inline matching factors, and a richer "Why this match?" panel.

## Scope

Frontend-only changes to the existing match UI. No data model or backend changes.

## Files to change

1. `src/components/shared/StatusBadges.tsx`
   - Update `MatchTypeBadge` to expose user-friendly cardinality labels: `exact` → `1:1 Exact`, `fuzzy` → `1:1 Fuzzy`, `many_to_one` → `M:1`, `one_to_many` → `1:M`, `many_to_many` → `M:M`, `suggested` → `Suggested`.
   - Add an optional `confidence` prop variant for "trust tone" (auto / review / manual).

2. `src/components/shared/ConfidenceBar.tsx`
   - Switch thresholds to traffic-light bands so it matches the new rules (≥85 green / auto, 60–84 yellow / review, <60 red / manual).
   - Add a small text label ("Auto", "Review", "Manual") next to the % so the trust tier is readable without color alone (a11y).

3. New `src/components/recon/MatchFactors.tsx`
   - Compact inline strip of factor chips for a `MatchRow`: Reference, Amount, Date, Party.
   - Each chip shows a tone (success / warning / danger / muted) derived from `MatchRow.features` (reference similarity, amount delta/tolerance, date proximity in days, party/vendor match).
   - Helper to compute factor signals from `m.aSide` / `m.bSide` using existing utilities in `src/lib/recon/similarity.ts` (`refSimilarity`, `amountCloseness`, `dateProximity`, `tokenJaccard`) — pure derivation, no new state.
   - Each chip has a tooltip with the underlying value (e.g. "INV-2101 ↔ 2101 · 92% similar", "Δ $0 · within $1 tolerance", "Same day", "Globex Corp ↔ Globex").

4. New `src/components/recon/WhyThisMatch.tsx`
   - Expandable "Why this match?" panel used inside the explain drawer (replaces the current free-form Reasoning + Features blocks, kept as content).
   - Sections:
     - **Confidence verdict** — large %, tier label (Auto / Review / Manual), recommended action.
     - **Matching factors** — same chip strip as inline, but expanded with progress bars and numeric values.
     - **Rules triggered** — derived from `m.reasoning` plus rule labels (exact-ref, fuzzy-ref, amount-tolerance, date-window, party-token, sum-grouping).
     - **Transformations applied** — derived from `t.reference` vs `t.normalizedRef` for each side ("Removed prefix INV-", "Stripped non-numeric chars"), plus regex/normalization summary when present.
     - **Historical pattern** — only when `m.type === "fuzzy"` or `"suggested"`: a short "Seen N times before for {party}" line backed by mock data (read from `sampleMatches` count by party) so it renders without backend work.
   - Each section uses shadcn `Collapsible` so power users can drill in without overwhelming the default view.

5. `src/pages/ReconciliationEngine.tsx`
   - Match table:
     - Add a left tone strip on each `<tr>` (border-l-4) colored by confidence tier (green / yellow / red) so rows are scannable.
     - Render the new `<MatchFactors />` strip under the Source A / Source B refs (one row, four chips, wraps on small screens).
     - Replace the current `<MatchTypeBadge />` label with the new cardinality wording.
     - Keep Accept / Reject / Explain actions; add a tier label next to the confidence bar.
   - Explain drawer:
     - Swap the current Reasoning + Feature contributions blocks for the new `<WhyThisMatch />` panel.
     - Keep the existing Source A / Source B detail cards and Accept / Send to exceptions buttons.
   - Summary chips stay; relabel "Exact" → "1:1 Exact" and "M:M / 1:M / M:1" → "Multi-leg" for consistency with the new badge wording.

6. `src/index.css`
   - Add three small utility classes for the row tone strip (`.confidence-strip-auto`, `.confidence-strip-review`, `.confidence-strip-manual`) using existing semantic tokens (`success`, `warning`, `danger`) so colors stay theme-aware in light/dark.

## Trust tier rules (single source of truth)

Add a tiny helper in `src/lib/recon/trust.ts`:

```text
confidence >= 85  →  tier "auto"    label "Auto-match"   tone success
confidence >= 60  →  tier "review"  label "Needs review" tone warning
confidence <  60  →  tier "manual"  label "Manual"       tone danger
```

`ConfidenceBar`, `WhyThisMatch`, the row tone strip, and the summary chips all consume this helper so thresholds never drift.

## Out of scope

- No changes to `runMatch` scoring, RLS, edge functions, or persisted data.
- No new database columns; "historical pattern" is derived from existing mock data only.
- No changes to the Exceptions or Audit pages.

## QA checklist

- Table rows show a green / yellow / red left strip matching the confidence tier.
- Each row shows four factor chips with tooltips that reflect the underlying values.
- Match type column reads `1:1 Exact`, `1:1 Fuzzy`, `1:M`, `M:1`, `M:M`, or `Suggested`.
- Explain drawer opens a collapsible "Why this match?" panel with Confidence verdict, Matching factors, Rules triggered, Transformations applied, and (for fuzzy/suggested) Historical pattern.
- Existing Accept / Reject / Send-to-exceptions flows still work and toast as before.
- Layout remains usable at the current 939-px preview width and on mobile.
