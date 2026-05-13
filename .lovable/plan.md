
# ReconIQ End-to-End Test Plan

Goal: prove the full pipeline works — ingest → normalize → rules → reconcile → explain → approve → dashboard — across the 7 new edge functions and the existing UI.

## Layer 1 — Edge function integration tests (Deno)

One test file per function under `supabase/functions/<name>/index.test.ts`, using `https://deno.land/std/dotenv/load.ts` to read `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`. A shared `_shared/test-helpers.ts` will:

- sign in a fixture user (or create one via `supabase.auth.signUp` + email-confirm bypass if available; otherwise the test asks for `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` env vars),
- expose `authedFetch(path, init)` that invokes the function with the bearer token,
- always `await res.text()` to avoid Deno resource leaks.

Cases per function:

1. **ingest-transactions** — happy path inserts N rows; duplicates detected on second call; missing-reference and bad-date rows reported under `invalid`; 401 without auth; 400 on missing `side`.
2. **normalize-transactions** — re-runs against an `upload_version_id`; `normalized_ref` updated; row count matches.
3. **rules-crud** — `create` → `list` shows it ordered by priority desc → `toggle` flips `active` → `update` bumps `version` → `delete` removes it; each writes a `rule_logs` row.
4. **reconcile-run** — seed 5 A-side and 5 B-side txns where 3 should match cleanly; assert returned `matches`, `avg_confidence`, that `match_logs.signals` includes `scores` + `weights`, transactions move to `matched`, leftovers become `exceptions_v2`.
5. **matches-explain** — GET `?id=<match>` returns `match`, `rule`, `transactions`, `signals`, `explanation`, `actions`; 404 on bad id; 401 without auth.
6. **match-actions** — `approve` flips status to `accepted` and increments `rule_telemetry.accepts`; `reject` increments `rejects`; `comment` appends to `match_actions` only.
7. **dashboard** — after the seeded run: `transactions.total`, `auto_match_pct`, `aging` buckets, `matches.by_status`, `exceptions.by_category`, and `rule_health[]` with `score`/`band`/`flags` are all populated and internally consistent (`matched + exception + open === total`).

Test data is namespaced (random `source_file = "e2e-<uuid>"`) so reruns don't collide; teardown deletes by that namespace.

## Layer 2 — Full pipeline scenario test

A single Deno test (`supabase/functions/_shared/e2e_pipeline.test.ts`) that runs the realistic flow in order:

```text
ingest A → ingest B → rules-crud(create exact_match) → reconcile-run
  → matches-explain(first match) → match-actions(approve) → dashboard
```

Asserts the per-step outputs chain correctly (e.g. `dashboard.matches.by_status.accepted >= 1`).

## Layer 3 — UI smoke via existing Playwright

Add `e2e/recon-pipeline.spec.ts` that:

1. Loads `/auth`, logs in with the storage-state fixture in `e2e/fixtures/storageState.json`.
2. Visits `/upload`, uploads `e2e/fixtures/sample-bank.csv` for sides A and B.
3. Navigates to `/rule-engine`, creates an exact-match rule, clicks "Run".
4. Asserts at least one row appears in the matches table and "Why this match?" expands with signal bars.
5. Approves a match; verifies the row's status badge updates.
6. Visits `/dashboard`; asserts auto-match % > 0.

Reuses existing `playwright.config.ts`; runs through the CI workflow already in `.github/workflows/e2e.yml`.

## What I need from you before running

- Confirm a **fixture test user** that has KYC `verified` on its active org (the write RLS gate requires `is_kyc_verified`). If none exists, I'll add a tiny seeding migration that flips a known dev user's org to `verified` (gated to an explicit email).
- Permission to **insert namespaced test rows** into your live Cloud DB (they'll be cleaned up after each run, but they hit the real backend — there's no separate test project).
- Whether to wire these into CI (`.github/workflows/e2e.yml`) now or just as on-demand `supabase--test_edge_functions` runs first.

Once you confirm, I'll create the test files and run them via `supabase--test_edge_functions` + Playwright, then report pass/fail per case.
