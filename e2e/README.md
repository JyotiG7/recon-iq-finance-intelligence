# ReconIQ End-to-End Test Suite

Playwright covers every major surface of ReconIQ: dashboard, reconciliations, exceptions (incl. heatmap drill-down), copilot, AI learning, what-changed delta, risk heatmap, board-pack PDF export, navigation, and responsive layout.

## One-time setup — capture an authenticated session

Tests reuse a saved storage state so they don't sign in each time.

```bash
# 1. Make sure the dev server is running (default http://localhost:8080)
# 2. Capture a session — opens a real browser; sign in, the script saves state when /app loads
bun run e2e/scripts/capture-auth.ts

# To capture against the published preview instead:
PLAYWRIGHT_BASE_URL=https://reconiq.lovable.app bun run e2e/scripts/capture-auth.ts
```

This writes `e2e/fixtures/storageState.json`. Keep it out of source control.

## Running in CI

A GitHub Actions workflow at `.github/workflows/e2e.yml` runs Playwright on every pull request and on pushes to `main`. It builds the app, serves it via `vite preview`, and runs the suite against `http://localhost:8080`.

Because `storageState.json` cannot be committed, CI sets `SKIP_AUTH_SPECS=1`, which tells `playwright.config.ts` to ignore every spec that requires a signed-in session (dashboard, reconciliations, exceptions, copilot, etc.). The public `auth.spec.ts` still runs.

Artifacts uploaded on every run (open the PR's **Checks** tab → **E2E Tests** → **Artifacts**):

- `playwright-report` — full HTML report (14-day retention)
- `playwright-test-results` — traces, videos, and screenshots for any failed test (7-day retention)

### Enabling the full suite in CI

The `e2e-auth` job in `.github/workflows/e2e.yml` runs the entire suite (including dashboard, exceptions, copilot, etc.) against a real signed-in session. It auto-skips when credentials are missing.

To enable it, add two repo secrets:

- `E2E_USER_EMAIL` — email of a dedicated test account
- `E2E_USER_PASSWORD` — its password

When both are present, the job builds the app, signs in headlessly via `e2e/scripts/capture-auth.ts` (which detects the env vars), saves `storageState.json`, and runs the full Playwright suite. Reports are uploaded as the `playwright-report-auth` artifact.

## Run the suite

```bash
# Headless against the running dev server
bunx playwright test

# UI mode (recommended while developing tests)
bunx playwright test --ui

# Single spec
bunx playwright test e2e/risk-heatmap.spec.ts

# Against the published preview
PLAYWRIGHT_BASE_URL=https://reconiq.lovable.app bunx playwright test
```

## Reports

- HTML report: `playwright-report/index.html`
- On failure: trace, screenshot, and video are retained next to the report.

## How AI calls are stubbed

Each spec that exercises an AI surface installs `stubChatCopilot(page)` from `e2e/utils/seed.ts`. It intercepts `**/functions/v1/chat-copilot` and returns canned JSON keyed by the `mode` field (`delta_narrative`, `executive_summary`, `root_cause`, `cluster_summary`, `explain_decision`, `learning_narrative`, default streaming chat). Tests are deterministic and never call the real model.

To smoke-test with the real edge function, comment out the `stubChatCopilot` call in a single spec and re-run.

## Layout

```
e2e/
  auth.spec.ts
  dashboard.spec.ts
  reconciliations.spec.ts
  reconciliation-engine.spec.ts
  exceptions.spec.ts
  exceptions-drilldown.spec.ts
  copilot.spec.ts
  ai-learning.spec.ts
  whats-changed.spec.ts
  risk-heatmap.spec.ts
  board-pack.spec.ts
  upload.spec.ts
  audit.spec.ts
  team-settings.spec.ts
  navigation.spec.ts
  responsive.spec.ts
  fixtures/
    storageState.json    # generated, gitignored
    sample-bank.csv
  scripts/
    capture-auth.ts
  utils/
    seed.ts              # AI stub + helpers
    selectors.ts
```
