# Update Landing & Features with newly shipped capabilities

The Rule Engine (with Rule Simulation and Rule Health) and the unified Workspace tab shell shipped recently but aren't represented on either marketing surface. We'll add them and refresh copy where existing entries now under-sell what's live.

## What's missing today

Not surfaced on `/` or `/features`:
- **Rule Engine** (`/rules`) — deterministic rules-first matching, versioning, telemetry
- **Rule Simulation** — dry-run a rule on historical data, see matches/accuracy/impact before deploying
- **Rule Health** — per-rule scores, bands (excellent → at_risk), accuracy/override flags
- **Unified Workspace** (`/workspace`) — Upload + Matching + Exceptions in one tabbed surface with KPI bar
- Copy refresh for AI Match Engine to reference the new explainable signals/weights pipeline

## Changes

### `src/pages/Features.tsx`
1. Add a new group **"Rules & Governance Logic"** (insert before the existing "Governance" group) with three feature cards:
   - **Rule Engine** (`/rules`, live) — icon `Settings2` or `Workflow`. Highlights: Versioned rules, Telemetry, Priority order.
   - **Rule Simulation** (`/rules`, live) — icon `FlaskConical`. Highlights: Historical dry-run, Accuracy preview, Impact diff.
   - **Rule Health** (`/rules`, live) — icon `HeartPulse` or `Activity`. Highlights: Per-rule score, Override flags, At-risk detection.
   Each gets the standard `detail` (tagline, screenshot, 3-step workflow, routes).
2. Add a **Workspace** card to the existing "Workspace" group:
   - **Unified Workspace** (`/workspace`, live) — icon `LayoutGrid`. Tabs for Upload / Matching / Exceptions, live KPI bar, quick filters.
3. Tighten the AI Match Engine card copy to mention rule-driven matching + explainable signals (no structural change).

### `src/pages/Landing.tsx`
1. **Intelligence section** (`#intelligence`) — add three cards alongside the existing six:
   - Rule Engine → `/rules`
   - Rule Simulation → `/rules`
   - Rule Health → `/rules`
   Grid stays `lg:grid-cols-3` (will become 9 cards in 3 rows).
2. **Nav** — add a `Rules` anchor link (or keep the existing nav and rely on the Intelligence section). Decision: keep nav unchanged to avoid crowding.
3. **Workflow section** — add a 5th step "Govern with Rules" or update step 02 to mention rule engine. Decision: update step 02 copy to "AI + Rules Matching" so the 4-column grid stays clean.
4. **Hero pill / sub-headline** — minor copy nudge to mention "rules-first, AI-assisted" to reflect the deterministic-first principle from the backend brief.

### Out of scope
- No backend, route, or component logic changes.
- No new images — reuse `imgEngine` for the Rule cards' screenshots (placeholder until dedicated assets are commissioned).
- No changes to `FeatureDetailDrawer.tsx` (existing schema already supports the new entries).

## Technical notes
- New icons imported from `lucide-react`: `Settings2`, `FlaskConical`, `HeartPulse`, `LayoutGrid`.
- Status uses existing `"live"` enum.
- All new card `to` targets resolve to existing routes (`/rules`, `/workspace`).
- All copy uses semantic tokens already in use (`text-accent-ai`, `bg-surface-1`, etc.) — no new design tokens.
