
# ReconIQ — MVP Build Plan

A clickable, investor-demo-ready prototype of an AI-powered Financial Reconciliation & Close Intelligence Platform. Frontend-only (no backend yet) — every interaction works against a realistic in-memory finance dataset, so the product feels like it's already in use.

## Phase 1 scope (this build)

Three deeply polished modules, glued together by a premium app shell:

1. **Financial Close Dashboard** — close progress, KPIs, risk heatmap, entity status, AI insights.
2. **AI Reconciliation Engine** — workspace to run a recon, see exact + fuzzy AI matches, confidence scores, and explainability panels.
3. **Exception Management Workspace** — AI-prioritized exceptions with root cause, suggested resolutions, comments, and approvals.

Plus supporting surfaces required for a credible demo:
- **Smart Upload Center** (drag/drop + AI column mapping preview)
- **Reconciliations list** (single repository view across periods/entities)
- **Audit Trail** (immutable log)
- **Settings** (theme, entity selector, role permissions matrix — read-only view)

Out of scope for Phase 1 (stubbed nav items marked "Coming soon"): AI Copilot chat, ERP Integration Hub, Risk Intelligence, Compliance Center, Predictive Analytics, Multi-currency consolidations.

## Visual & UX direction

- **Dark mode default**, fully tokenized light mode. Theme toggle in top bar.
- **Aesthetic:** Linear/Vercel minimalism + Stripe/Ramp executive polish. Deep graphite canvas, electric violet→blue AI accent, subtle dotted grid texture, glassmorphic panels with soft shadows, sharp typographic hierarchy (Inter Tight display, Inter body, JetBrains Mono for figures/IDs).
- **Density:** dense but breathable. Tabular numerals everywhere financial.
- **Motion:** Framer Motion for page transitions, count-up KPIs, row reveal, exception drawer, AI "thinking" shimmer, theme cross-fade. Respect `prefers-reduced-motion`.
- **Empty/loading states:** illustrated and on-brand, not generic spinners.
- **Microcopy:** finance-native, confident, no marketing fluff.

## App shell

- Collapsible sidebar (icon-rail mode) with grouped nav: Workspace / Reconciliation / Governance / Settings.
- Top bar: entity switcher, period selector (e.g. "Nov 2026 Close"), global ⌘K command palette, notifications bell, theme toggle, **role switcher avatar menu**.
- Sticky command bar (`cmdk`) — jump to recon, exception, entity, action ("Run match", "Export audit", "Switch to Auditor").
- Keyboard shortcuts: `g d` dashboard, `g r` recons, `g e` exceptions, `g u` upload, `?` help, `t` toggle theme.

## Role switcher (no auth)

Personas: **CFO, Controller, Finance Manager, Reconciliation Analyst, Auditor.** Selected role persists in `localStorage` and is exposed via `useRole()`. A `<RoleGate roles={[...]}>` wrapper hides/disables nav items, KPIs, action buttons, and sections. Each role has a tailored dashboard layout:

| Role | Default landing | Key widgets |
|---|---|---|
| CFO | Close Dashboard | Close readiness score, financial impact, SLA breaches, risk heatmap, exec summary card |
| Controller | Close Dashboard | Approval queue, entity status grid, variance tracking, compliance alerts |
| Finance Manager | Reconciliations | Team workload, period progress, exception aging |
| Analyst | Exception Workspace | Assigned exceptions, AI suggestions, upload shortcut, matching console |
| Auditor | Audit Trail | Immutable log, timeline replay, approval history, export reports (recon actions disabled) |

Switching role animates a layout reflow and shows a toast: *"Now viewing as Controller — permissions updated."*

## Module detail

### Close Dashboard
- Hero: **Close Readiness Score** (0–100, animated radial), days-to-close countdown, % reconciliations complete.
- KPI strip: Total recons, Auto-matched %, Open exceptions, Financial impact (₹/$).
- **Entity status grid** — sortable cards per entity (status, owner avatar, SLA pill).
- **Risk heatmap** — entity × recon-type matrix, intensity = exception value.
- **Trend chart** — close progression vs prior 3 months (Recharts area).
- **AI Insights panel** — 3–5 generated bullets ("3 entities trending late vs Oct — APAC drives 62% of variance").
- Activity feed (right rail).

### AI Reconciliation Engine
- Layout: left = source A ledger, right = source B ledger, center = match canvas.
- **Auto-match run:** progress stepper (Parsing → Normalizing references → Exact match → AI fuzzy match → Confidence scoring). Animated, ~3s simulation.
- Result summary chips: Exact, Fuzzy, M:M, Unmatched, Suggested.
- **Match table** with confidence bar (color-graded), match-type badge (1:1, M:1, 1:M, M:M), and **Explain** button → side drawer with AI reasoning ("Reference INV-2101 normalized to 2101; amount within 0.02% tolerance; date diff 1 day → confidence 96%").
- Inline accept/reject; bulk actions; "Send to Exception" for low-confidence rows.
- Reference normalization preview chip ("INV-2101 → 2101").
- Empty state: drop-zone CTA → routes to Smart Upload.

### Exception Workspace
- Three-pane layout: filterable list ← detail → AI assistant rail.
- **AI prioritization:** sorted by composite score (financial impact × age × risk). Priority badges.
- Detail view: linked transactions, **root cause** (timing diff / missing entry / FX revaluation / duplicate / reference mismatch), suggested resolution card with "Apply suggestion" CTA, attachments, threaded comments, approval workflow stepper.
- Bulk select → assign / approve / dispute.
- Aging buckets, owner filter, entity filter, value bands.

### Supporting screens
- **Smart Upload Center:** drag-drop zone, file chips with parse progress, AI column mapper (auto-suggested mapping with confidence per column, user can override), validation results, "Use for reconciliation" CTA.
- **Reconciliations list:** dense table — period, entity, type, status, owner, exceptions, value, last run; row click → Reconciliation Engine.
- **Audit Trail:** immutable timeline with filters (actor, action, entity, date), expandable JSON diff per event, export CSV/PDF (mock).
- **Settings:** theme, default entity, role permissions matrix (read-only visualization of RBAC), shortcuts cheatsheet.

## Mock data

Seed module `src/lib/mock/` with realistic finance fixtures:
- 6 entities (Acme India Pvt Ltd, Acme US Inc, Acme EMEA BV, Acme APAC Pte, Acme LatAm SA, Acme Holdings).
- 4 recon types (AR, AP, Bank, Intercompany).
- ~800 transactions with reference variants (INV-, 2101, INV2101, etc.) so fuzzy matching looks real.
- ~40 exceptions across categories with attachments/comment stubs.
- ~120 audit events.
- Close periods Sep / Oct / Nov 2026.

State held in Zustand stores per domain (`useReconStore`, `useExceptionStore`, `useAuditStore`, `useRoleStore`, `useEntityStore`). All mutations go through stores so role permissions can gate them centrally.

## Architecture

```text
src/
  app/                       app shell, providers, theme, command palette
    AppShell.tsx
    CommandPalette.tsx
    TopBar.tsx
    Sidebar.tsx
  pages/
    Dashboard.tsx
    Reconciliations.tsx
    ReconciliationEngine.tsx
    Exceptions.tsx
    UploadCenter.tsx
    AuditTrail.tsx
    Settings.tsx
    ComingSoon.tsx
  modules/
    dashboard/                widgets, heatmap, readiness score
    reconciliation/           match table, explain drawer, run stepper
    exceptions/               list, detail, ai-rail, workflow
    upload/                   dropzone, column-mapper, validator
    audit/                    timeline, diff viewer
    shared/                   KpiCard, EntityPill, ConfidenceBar, RolePill, EmptyState
  lib/
    mock/                     entities, transactions, exceptions, audit, periods
    stores/                   zustand stores
    rbac/                     role definitions + permission matrix + <RoleGate>
    format/                   currency, dates, references
    hooks/                    useShortcut, useRole, useEntity
  styles/
    tokens.css                semantic HSL tokens (dark + light)
```

Design system: extend `index.css` + `tailwind.config.ts` with semantic tokens (`--surface-1/2/3`, `--accent-ai`, `--accent-ai-glow`, `--success`, `--warning`, `--danger`, `--grid`, `--glass`, custom shadow + gradient tokens). All components consume tokens — never raw colors.

Libraries to add: `framer-motion`, `recharts`, `cmdk`, `zustand`, `react-dropzone`, `date-fns`, `@tanstack/react-table`, `lucide-react` (already in shadcn). All tree-shakable; bundle stays light.

## Acceptance checks

- All 5 roles render distinct dashboards and gate at least one nav item / action each.
- Theme toggle flips the entire UI cleanly (no hardcoded colors anywhere).
- ⌘K opens command palette, navigates, and triggers actions.
- Run match on a sample recon produces animated stepper → match table with mixed exact/fuzzy/M:M results and working Explain drawer.
- Drag-drop in Upload Center previews columns with AI-suggested mapping.
- Exception detail flows: open → review AI suggestion → approve → status updates + audit log entry written.
- Auditor cannot see action buttons (visually disabled with tooltip).
- Responsive down to 1024px (laptop demo); usable on tablet, gracefully simplified on mobile.
- No console errors; smooth 60fps animations on a typical laptop.

## Phase 2 (later, not in this build)

AI Copilot chat (Lovable AI streaming), real auth + Lovable Cloud persistence, ERP Integration Hub, Risk Intelligence, Compliance Center, Predictive close intelligence, multi-currency consolidations, real Excel parsing pipeline.
