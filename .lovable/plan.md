
# ReconIQ Backend & Rule Engine — Implementation Plan

Today most reconciliation logic in ReconIQ runs in the browser (Zustand stores, `src/lib/recon/*`). This plan moves the system of record to Lovable Cloud (Postgres + Edge Functions) so rules, matches, explanations, and approvals are durable, multi-user, auditable, and API-driven — while keeping the existing UI working.

## Scope

In scope: schema, RLS, edge function APIs, server-side rule + matching engine, explainability store, exception + approval flow, wiring existing UI to the new APIs.

Out of scope: replacing the AI Assist / Simulation / Health UIs (they keep working, fed by new tables); any non-Postgres background worker infra (we use synchronous edge functions + batch processing; cron can be added later).

## Architecture

```text
 Client (React)
   │  supabase.functions.invoke(...)
   ▼
 Edge Functions (Deno)
   ├─ ingest-transactions      → transactions, upload_versions
   ├─ normalize-transactions   → updates transactions.normalized_data
   ├─ rules-crud               → rules (+ rule_logs)
   ├─ reconcile-run            → matches, match_logs, exceptions
   ├─ match-actions            → approve / reject / comment
   └─ matches-explain          → GET explanation
   ▼
 Postgres (RLS by organization_id)
```

All services are multi-tenant via `organization_id` + existing `is_org_member` / `is_kyc_verified` helpers. Deterministic rules run first; AI assist remains advisory.

## Database (new tables, all RLS-scoped to org)

- **upload_versions** — `organization_id`, `side` (A/B), `source_file`, `sheet_name`, `row_count`, `uploaded_by`, `mapping jsonb`.
- **transactions** — `organization_id`, `upload_version_id`, `side`, `raw_data jsonb`, `normalized_data jsonb`, `reference`, `normalized_ref`, `amount numeric`, `txn_date date`, `entity text`, `currency text`, `party text`, `status text` (`open|matched|exception`), `dedupe_hash text`. Unique `(organization_id, dedupe_hash)`.
- **rules** — `organization_id`, `name`, `type` (`exact_match|transformation_match|tolerance_match|aggregation_match`), `conditions jsonb`, `priority int`, `scope jsonb` (`{kind:'global'|'vendor'|'account', value}`), `active bool`, `version int`, `created_by`, `approved_by`.
- **rule_logs** — `organization_id`, `rule_id`, `changes jsonb`, `actor`, `created_at` (audit of CRUD + version bumps).
- **matches** — `organization_id`, `transaction_ids uuid[]`, `match_type` (`one_to_one|one_to_many|many_to_one|many_to_many`), `rule_id`, `confidence_score int`, `status` (`auto|review|accepted|rejected`), `created_at`.
- **match_logs** — `organization_id`, `match_id`, `signals jsonb` (reference/amount/date/entity sub-scores + weights + transformations), `explanation text`, `created_at`.
- **exceptions_v2** — `organization_id`, `transaction_id`, `match_id` (nullable), `category` (`timing_difference|permanent_difference|acceptable_variance|investigation_required`), `reason text`, `status text`, `assigned_to`, `ai_suggestion jsonb`. (Existing `tenant_exceptions` is preserved; new table avoids breaking it.)
- **match_actions** — `organization_id`, `match_id`, `actor`, `action` (`approve|reject|comment`), `comment text`, `created_at`.
- **rule_telemetry** — `organization_id`, `rule_id`, `uses int`, `accepts int`, `rejects int`, `overrides int`, `sum_confidence int`, `last_used_at`. Updated by `reconcile-run` and `match-actions`.

Indexes: `transactions(organization_id, normalized_ref)`, `(organization_id, txn_date)`, `(organization_id, amount)`, `(organization_id, entity)`, `matches(organization_id, status)`, `rules(organization_id, active, priority desc)`.

RLS pattern (mirrors existing tables): read = `is_org_member(organization_id) OR is_super_admin(auth.uid())`; write = same plus `is_kyc_verified(organization_id)`. Audit writes via existing `audit_events` table.

## Services (edge functions)

1. **ingest-transactions** (`POST`) — body: `{ side, source_file, sheet_name, mapping, rows[] }`. Creates `upload_versions` row, normalizes each row server-side (reuses logic ported from `src/lib/recon/normalize.ts`), validates required fields/date format, computes `dedupe_hash = sha1(side|normalized_ref|amount|txn_date|entity)`, batch-inserts transactions with `ON CONFLICT (organization_id, dedupe_hash) DO NOTHING`. Returns counts (`inserted`, `duplicates`, `invalid` with row indices).
2. **normalize-transactions** (`POST`) — re-runs normalization against existing rows for a given `upload_version_id` or full org. Used after rule/transform updates.
3. **rules-crud** (`POST` with `op` = `list|create|update|delete|toggle`) — validates with Zod, bumps `version`, writes `rule_logs`. Returns rules ordered by `priority desc`.
4. **reconcile-run** (`POST`) — body: `{ scope?, dryRun? }`. Loads active rules in priority order, loads side-A/B transactions in batches (cursor by date), and for each rule:
   - generate candidates per rule type (exact ref, transformed ref, tolerance window, aggregation buckets);
   - score candidates with weighted signals (reference similarity, amount closeness, date proximity, entity match);
   - pick best candidate above threshold; assign confidence 0–100;
   - persist `matches` + `match_logs` (signals JSON + human-readable explanation); mark transactions `matched`;
   - leftover transactions → `exceptions_v2` with AI category suggestion.
   Writes `rule_telemetry` deltas. Returns summary stats. Designed for batch processing (chunks of 500) so a single invocation handles realistic volumes; long runs can later move to pg_cron.
5. **match-actions** (`POST`) — `approve|reject|comment`. Updates `matches.status`, appends to `match_actions`, increments telemetry (`accepts/rejects/overrides`), writes `audit_events`.
6. **matches-explain** (`GET`) — returns `{ match, rule, transformations, signals, explanation, competing_candidates }` from `matches` + `match_logs`. Powers the existing "Why this match?" UI.

All functions: CORS via `npm:@supabase/supabase-js@2/cors`, JWT validated in code, Zod input validation, scoped to caller's `current_org_id()`.

## Frontend wiring (no UI redesign)

- `src/lib/stores/matchRules.ts` → thin wrapper over `rules-crud` (keep Zustand cache, hydrate from server).
- `src/lib/recon/ruleEngine.ts` → keep client-side preview/simulation; production runs call `reconcile-run`.
- `ExecutionPanel`, `RuleHealthPanel`, `SimulationPanel`, `WhyThisMatch`, `AiAssistPanel` → swap data sources to new tables; component shapes unchanged.
- `UploadCenter` → `ingest-transactions`.
- Approval/exception screens → `match-actions` + `exceptions_v2`.

## Migration order

1. Migration #1: create all tables, indexes, RLS policies, supporting enums.
2. Deploy edge functions (`ingest`, `rules-crud`, `reconcile-run`, `match-actions`, `matches-explain`, `normalize`).
3. Wire stores/pages to functions; keep mock data as fallback for unauthenticated demos.
4. Backfill: optional one-time client action that pushes current local Zustand rules to the server.

## API surface (via `supabase.functions.invoke`)

| Spec endpoint | Implementation |
|---|---|
| `POST /transactions/upload` | `ingest-transactions` |
| `POST /reconcile/run` | `reconcile-run` |
| `GET /matches`, `GET /matches/{id}` | `supabase.from('matches').select(...)` (RLS) |
| `POST /matches/{id}/approve|reject` | `match-actions` |
| `GET /matches/{id}/explanation` | `matches-explain` |
| `GET /rules`, `POST /rules` | `rules-crud` |
| `GET /dashboard` | direct table reads (existing dashboards) |

## Principles enforced

- Deterministic rules first, AI assists after — `reconcile-run` only consults AI suggestions for unmatched residue.
- No black-box: every match writes `match_logs.signals` + `explanation`.
- Full audit trail: `rule_logs`, `match_actions`, `audit_events`.
- Modularity: each concern is its own edge function and table.
- Performance: batch inserts/selects, dedupe hash, indexed reference/amount/date/entity, priority-ordered rule loop.

## Open questions before I start migration

1. Keep existing `tenant_exceptions` and add `exceptions_v2` (safer), or migrate it in place?
2. Should `reconcile-run` be synchronous for now (works up to ~50k tx per side) or do you want pg_cron + chunked job rows from day one?
3. Approver vs reviewer: enforce via existing `app_role` (`admin` approves, `member` reviews) or add a dedicated `recon_role`?

I'll wait for plan approval (and any answers above) before touching code.
