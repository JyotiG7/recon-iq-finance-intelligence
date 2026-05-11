## Automated Playwright E2E Suite for ReconIQ

Set up Playwright and write end-to-end specs covering every major surface. Tests assume the user is already signed in (session reused via storage state captured once from the running preview).

### Setup

- Add dev deps: `@playwright/test`, `playwright`.
- New files:
  - `playwright.config.ts` — base URL from `PLAYWRIGHT_BASE_URL` (defaults to `http://localhost:8080`), `trace: "on-first-retry"`, `video: "retain-on-failure"`, single chromium project, 30s timeout, html reporter.
  - `e2e/fixtures/storageState.json` — captured logged-in session (gitignored). Generated once via `e2e/scripts/capture-auth.ts` (interactive — opens browser, user signs in, hits Enter, file saved).
  - `e2e/utils/selectors.ts` — shared `data-testid` map and helper queries.
  - `e2e/utils/seed.ts` — small helpers (e.g. open command palette, dismiss copilot dock).
- Add npm scripts:
  - `test:e2e` — `playwright test`
  - `test:e2e:ui` — `playwright test --ui`
  - `test:e2e:auth` — runs the capture-auth helper

### Spec files (one per feature area)

Each spec uses the saved storage state and navigates from `/app`.

1. **`e2e/auth.spec.ts`** — verifies storage state lands on `/app` (not `/auth`); profile menu visible; sign-out returns to `/auth`.
2. **`e2e/dashboard.spec.ts`** — Command Center KPIs render; Close Prediction card present; Live Activity Stream emits items; "What changed this week" + "Risk heatmap" intelligence cards link correctly; Export Board Pack button opens dialog.
3. **`e2e/reconciliations.spec.ts`** — list renders ≥10 rows; status badges visible; row click opens engine; Playback Theater opens via row action and timeline scrubs.
4. **`e2e/reconciliation-engine.spec.ts`** — engine page loads with match grid; filter chips toggle; confidence badges visible.
5. **`e2e/exceptions.spec.ts`** — list/graph view toggle; search filter; selecting row shows detail + Root Cause panel; "Investigate with AI" triggers `chat-copilot` request (intercept via `page.waitForResponse` matching `chat-copilot`); comment submit appends.
6. **`e2e/exceptions-drilldown.spec.ts`** — visit `/exceptions?source=heatmap&entity=ACME-IN&period=W3`, assert banner chips render, list filtered, "Clear" removes filter, URL params drop.
7. **`e2e/copilot.spec.ts`** — `/copilot` page loads; suggested prompt sends a message; streaming response appears; voice button visible; global dock toggles open/closed.
8. **`e2e/ai-learning.spec.ts`** — timeline renders signals; accuracy chart present; category filter changes count.
9. **`e2e/whats-changed.spec.ts`** — period toggles (WoW / MoM / QoQ) re-render metric grid; AI narrative panel transitions from loading → text (waitForResponse on `delta_narrative`); category bars + drivers list populated.
10. **`e2e/risk-heatmap.spec.ts`** — grid renders rows × 8 cols; dimension toggle (Entity / RootCause / Priority) changes rows; cell popover shows risk score, top causes, and "View N exceptions" link; clicking link navigates to `/exceptions` with `source=heatmap` params.
11. **`e2e/board-pack.spec.ts`** — open Export Board Pack dialog from Dashboard; toggle a section off; click Generate; intercept download event and assert PDF saved (`page.waitForEvent("download")`, filename matches `ReconIQ-BoardPack-*.pdf`, size > 5KB).
12. **`e2e/upload.spec.ts`** — Smart Upload page renders; file input attaches a small fixture CSV (`e2e/fixtures/sample-bank.csv`); column mapping UI appears.
13. **`e2e/audit.spec.ts`** — Audit Trail page loads with rows; category filter narrows count.
14. **`e2e/team-settings.spec.ts`** — Team page lists members; Settings page tabs render; theme toggle flips html class.
15. **`e2e/navigation.spec.ts`** — sidebar groups render (Workspace, Reconciliation, Governance, Intelligence, System); each non-coming-soon link navigates without console errors (asserted via `page.on("pageerror")`).
16. **`e2e/responsive.spec.ts`** — runs Dashboard + Exceptions + Risk Heatmap at 375px, 768px, 1280px, asserts no horizontal scroll on body and key elements visible.

### Network mocking strategy

For deterministic AI assertions, each spec that exercises `chat-copilot` uses `page.route("**/functions/v1/chat-copilot", ...)` to return a canned JSON payload matching the requested `mode` (`chat`, `delta_narrative`, `executive_summary`, `root_cause`, `cluster_summary`, `explain_decision`, `learning_narrative`). Keeps tests fast and offline-safe; one optional `@live` tagged spec hits the real function as a smoke test.

### Reporting

- HTML report at `playwright-report/`.
- On failure: trace, screenshot, video retained.
- A top-level `e2e/README.md` documents the auth-capture step, running locally, and tagged subsets (`--grep @smoke`).

### Out of scope

- CI pipeline wiring (GitHub Actions etc.).
- Cross-browser matrix (only Chromium initially).
- Mobile native gestures.
- Real PDF visual diff (filename + size only).
- Auth signup/KYC flows (handled via captured session, not exercised end-to-end).

Reply **approve** to scaffold the suite and write the specs.
