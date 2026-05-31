# Fix Vishal's bug list, then proceed with deck

All 8 issues stem from 5 root causes in code. One-shot fix, then re-shoot + rebuild PDF.

## Root causes

| # | Bug | Root cause |
|---|---|---|
| 1 | Audit Trail empty for current Reco | `Supplier Reco` was created via a direct insert path (not the `useReconciliations.create` flow that calls `syncAudit`). Going forward all CRUD paths call it; existing recon just needs a one-off backfill row. |
| 2 | Rule Engine entities = Demo only | `src/pages/RuleEngine.tsx:25` imports `entities` from `@/lib/mock/data` unconditionally. |
| 3 | Entity name = UUID | `NewReconciliationDialog.tsx:97` uses `value={o.id}` so org id is persisted into `reconciliations.entity`. Display layer also doesn't fall back to org name. |
| 4 | Financial Impact USD hardcoded | `Dashboard.tsx:188` always formats as USD; should group by currency. |
| 5 | "Time to close 9 days left" + "At-risk 2 of 6" hardcoded | `ReadinessCard` (`Dashboard.tsx:333-335`) has literal strings, not data. |
| 6 | What Changed = Demo entities | `useExceptions` store (`src/lib/stores/exceptions.ts:35`) seeds `seedExc` (Acme mock) unconditionally. |
| 7 | Predictive risk heatmap = Demo | Same root cause as #6 — same store powers `RiskHeatmap.tsx` and dashboard tile. |
| 8 | Rule "Entities" filter in created rules | Same as #2 — rule builder offers only mock `ENTITIES`. |

## Fix plan

### A. Entity is a real string, never the org UUID
- `NewReconciliationDialog.tsx`: change `<SelectItem value={o.id}>` → `value={o.name}` for user orgs (Demo entities still use their code). Update `defaultEntity()` accordingly.
- Add a tiny resolver `resolveEntityLabel(entity, orgsById, fallback)` in `src/lib/format.ts`: if `entity` looks like a UUID and matches an org id, return that org's name; otherwise return `entity`. Use it in Dashboard entity grid, Reconciliations list, AuditTrail target label, and the heat row labels.
- One-time backfill SQL for Vishal's existing recon: set `entity = 'Vishal Saxena'` (his org name).

### B. Demo data leaks for non-demo users
- `src/lib/stores/exceptions.ts`: start with empty arrays (`items: []`, `audit: []`) and add a `hydrate(isDemo)` action that loads seedExc only when `isDemo === true`. Wire from `AppShell` like the reconciliations store already does. WhatsChanged + RiskHeatmap will then show real (empty / seeded) data per account.
- `src/pages/RuleEngine.tsx`: derive entity choices from `useReconciliations((s) => s.items)` distinct `entity` values; add `useAuth().org.name` as the always-available fallback. Drop the mock import.

### C. ReadinessCard becomes real
- Replace `"9 days left"` with `daysUntil(orgMetadata.close_period_end)`; show `"—"` and grey it when no period set.
- Replace `"2 of 6"` with `at_risk / total_entities` computed from `byEntity` (`breach || (progress < 50)` counts as at-risk).
- Replace the static AI projection footer with a simple data-driven status: `on-track` if no breaches and ≥7 days, `at-risk` otherwise.

### D. Financial Impact = multi-currency aware
- Replace `fmtCurrency(sum, "USD", true)` with a grouped value: sum per currency, render the largest two as `"$12.4M · ₹68K"` (or `"$17.6M"` if single currency). Add a small "+1 more" tooltip if 3+ currencies.

### E. Audit trail backfill (one-off, scoped to Vishal's org)
- Single insert for the existing Supplier Reco: `reconciliation.created` event with snapshot of name/entity/type/currency/value. Future actions already call `syncAudit`.

## After the fixes

1. Re-shoot just the affected pages (Dashboard, Audit, Rules, What's Changed, Risk Heatmap) for the **walkthrough** org so the PDF stays clean — public + already-good pages don't need re-capture.
2. Rebuild `ReconIQ-Walkthrough_v3.pdf` (keep v1 and v2).
3. QA pass: page-by-page render check, target 25/25 ✅.

## Out of scope
- Rewriting the exceptions data model (still uses mock for demo accounts on purpose).
- Currency conversion / FX rates — multi-currency rollup just displays each currency natively.
- Reverting demo-walkthrough auth tweaks.

## Files touched
- `src/components/recon/NewReconciliationDialog.tsx`
- `src/pages/Dashboard.tsx` (ReadinessCard + Financial Impact KPI + entity label resolution)
- `src/pages/RuleEngine.tsx`
- `src/lib/stores/exceptions.ts`
- `src/app/AppShell.tsx` (wire `useExceptions.hydrate(isDemo)`)
- `src/lib/format.ts` (add `resolveEntityLabel`, `groupByCurrency`)
- One SQL backfill for Vishal's org

Estimated time: ~20 min app fixes + ~10 min re-shoot + rebuild.
