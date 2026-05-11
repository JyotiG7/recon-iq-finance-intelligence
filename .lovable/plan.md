## Phase C — Executive Intelligence Layer

Three features layered on top of existing foundations. No DB changes, no new edge function endpoints (reuse `chat-copilot`), no new secrets.

### C1. "What Changed?" Deep Delta Engine
Period-over-period intelligent diff across reconciliations, exceptions, and KPIs.

**New page:** `/whats-changed`
**New components:**
- `src/pages/WhatsChanged.tsx` — period selector (This Week vs Last Week / MoM / QoQ / custom)
- `src/components/delta/DeltaSummaryCard.tsx` — AI narrative ("Exceptions up 23%, driven primarily by 3 vendors…")
- `src/components/delta/DeltaMetricGrid.tsx` — KPI deltas with sparklines + variance bars
- `src/components/delta/DeltaCategoryBreakdown.tsx` — exception category shifts
- `src/components/delta/DeltaDriverList.tsx` — top contributing entities/vendors/accounts
- `src/components/delta/DeltaTimelineRibbon.tsx` — visual ribbon showing when shifts occurred

**Logic:** `src/lib/ai/delta.ts` computes period buckets from `useExceptions`, `useReconciliations` (zustand stores) + `reconciliation_runs` table. Feeds aggregates to `chat-copilot` with new `delta_narrative` mode for the executive summary.

**Dashboard widget:** small "What changed this week" card linking to the full page.

### C2. Executive Summary PDF Export
One-click CFO-ready board pack.

**Entry points:** button on Dashboard ("Export Board Pack"), Exceptions, and `/whats-changed`.
**New components:**
- `src/components/export/ExportBoardPackDialog.tsx` — period + sections + branding picker
- `src/components/export/BoardPackPreview.tsx` — on-screen preview before export
- `src/lib/export/boardPack.ts` — orchestrates data collection
- `src/lib/export/pdfRenderer.ts` — client-side PDF generation via `jspdf` + `jspdf-autotable` (no server calls, no new deps beyond these two)

**Sections (toggleable):**
1. Cover (org, period, generated-by)
2. Executive Summary (AI narrative via `chat-copilot` `executive_summary` mode)
3. KPI scorecard with deltas
4. Top exceptions with severity + AI root cause snippets
5. Reconciliation health & close prediction
6. AI learning summary (reuses `lib/ai/learning.ts`)
7. Appendix: full exception table

**Branding:** uses existing semantic tokens; logo from current org.

### C3. Predictive Risk Heatmaps
Risk/exposure heatmaps across entities and periods.

**New page:** `/risk-heatmap`
**New components:**
- `src/pages/RiskHeatmap.tsx` — toolbar (dimension X: weeks/months; dimension Y: entity/vendor/category/account)
- `src/components/heatmap/HeatmapGrid.tsx` — pure CSS grid with HSL intensity ramp using semantic tokens (`--heat-low`, `--heat-mid`, `--heat-high`, `--heat-critical`)
- `src/components/heatmap/HeatmapCellDetail.tsx` — popover with exception breakdown + AI explanation
- `src/components/heatmap/HeatmapLegend.tsx`
- `src/components/heatmap/RiskForecastStrip.tsx` — projected next-period risk per row

**Logic:** `src/lib/ai/riskScoring.ts` computes a composite risk score per cell from exception counts, severity weights, recurrence, and aging. `src/lib/ai/forecast.ts` does simple weighted moving average + recurrence boost for next-period forecast (deterministic, client-side).

**Dashboard widget:** mini 6×6 heatmap teaser linking to full page.

### Shared additions
- **Edge function:** add two modes to `supabase/functions/chat-copilot/index.ts` — `delta_narrative` and `executive_summary`. No new endpoint.
- **Sidebar:** under existing "Intelligence" group, add `What Changed`, `Risk Heatmap`. Board Pack export is an action button, not a route.
- **Tokens (`index.css`):** `--heat-low/mid/high/critical`, `--delta-up`, `--delta-down`, `--delta-neutral` (HSL).
- **New deps:** `jspdf`, `jspdf-autotable` only.

### Out of scope
- Server-side PDF rendering, scheduled email delivery of board packs, anomaly auto-alerts, multi-tenant benchmarking.

Reply **approve** to build, or reshape (e.g. "skip heatmap", "PDF only", "add scheduled delivery").
