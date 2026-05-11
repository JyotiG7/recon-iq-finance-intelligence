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
