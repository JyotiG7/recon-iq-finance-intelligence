# ReconIQ → AI Financial Operations Intelligence Platform

This is a large, multi-week scope (10 major features). To ship quality without breaking existing flows, I'll deliver in 3 phases. **This message proposes Phase A** (the highest-impact "wow" surface). Phases B and C will be separate approvals.

---

## Phase A — The "AI-native" core (this delivery)

Builds the surfaces that change the product's identity immediately.

### A1. AI Finance Copilot (`/copilot` + global dock)
- New route `/copilot` with full conversational workspace.
- Floating dock button in `AppShell` (bottom-right), expandable side panel, available on every authenticated route.
- Streaming chat UI (AI SDK + Lovable AI Gateway, `google/gemini-3-flash-preview`) via a new `chat-copilot` edge function.
- Context injection: serializes current dashboard KPIs, open exceptions, recent runs from existing zustand stores so answers reference real data.
- Suggested prompt chips ("Why is close readiness low?", "What changed since yesterday?", "Approval bottlenecks").
- Confidence badge + follow-up prompts under each answer.
- Persisted threads in localStorage (per the chat-agent contract — single-user dock, no DB threads needed yet).

### A2. AI Root Cause Engine (Exceptions upgrade)
- Adds an "AI Investigation" panel inside the existing Exceptions detail view (no route change).
- For each exception, an `Investigate with AI` action calls the same edge function with a structured-output schema returning:
  `{ rootCause, reasoning, confidence, recommendedAction, financialImpact, relatedExceptionIds[] }`.
- New components: `RootCauseCard`, `EvidenceTimeline`, `RelatedExceptionsList`, `ConfidenceMeter`.
- Caches result on the exception in the zustand store so re-opens are instant.

### A3. Financial Close Command Center (Dashboard upgrade)
- Keeps existing Dashboard route; reorganizes into a "Command Center" layout above current widgets.
- New KPI tiles: Auto-match rate, Manual review reduction, Hours saved, Open exposure, Approval SLA health, Predicted close completion.
- New `ClosePredictionCard` — risk level (Low/Med/High), expected delay days, primary drivers list, AI-generated narrative.
- New `LiveActivityStream` (right rail): animated feed seeded from `audit_events` + mock operational events, severity dots, pulse animation, grouped by time bucket.
- New `EntityHealthGrid` — small cards per entity (APAC/EMEA/AMER) with readiness ring + status.

### Shared building blocks (reused by Phases B/C)
- `src/components/ai/` — `AiPulse`, `StreamingText`, `ConfidenceBadge`, `InsightCard`, `SuggestedPrompts`.
- `src/lib/ai/context.ts` — collects live app state into a compact prompt context.
- `src/lib/stores/copilot.ts` — thread state, dock open/closed, last context snapshot.
- Edge function `supabase/functions/chat-copilot/index.ts` — streaming + structured-output modes, uses `LOVABLE_API_KEY` (already configured).

### Design
- Dark-first, navy + gold preserved. New tokens: `--ai-pulse`, `--ai-glow`, `--severity-{low,med,high,critical}` mapped from existing palette.
- Motion: subtle pulse on live elements, framer-motion stream-in for messages, no flashy effects.
- Inspirations: Notion AI dock, Linear command surface, Bloomberg density for Command Center.

### Out of scope for Phase A (deferred)
- Phase B: Exception Relationship Graph, Recon Playback Mode, AI Learning Visibility timeline.
- Phase C: "What Changed?" deep delta engine (basic version included in Copilot answers), Executive Summary export (PDF), predictive heatmaps across all entities.

---

## Technical notes (for the curious)

- AI calls go through a new edge function using AI SDK + `@ai-sdk/openai-compatible` against `https://ai.gateway.lovable.dev/v1`. No new secrets needed — `LOVABLE_API_KEY` is already provisioned.
- All new state is client-side zustand; no DB schema changes in Phase A. Audit events table is read-only consumed for the activity stream.
- Existing routes, RBAC checks, KYC gates, and the reconciliation engine are untouched.
- Adds `ai`, `@ai-sdk/openai-compatible`, `@ai-sdk/react` to the frontend; AI Elements components installed for the chat surface (`conversation`, `message`, `prompt-input`, `shimmer`).

---

## Deliverable from Phase A

After approval you'll get: Copilot dock everywhere, `/copilot` full page, AI investigation on exceptions, and a Command Center dashboard with live activity + close prediction. Phases B & C will be proposed once you've used Phase A and confirmed direction.

Reply **approve** to start Phase A, or tell me to reshape scope (e.g. "do A1 only first", "skip the dashboard rework", "include the relationship graph now").
