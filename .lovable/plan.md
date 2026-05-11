## GitHub Actions: Playwright E2E on every PR

Add a CI workflow that runs the existing Playwright suite on every pull request (and pushes to `main`) against a locally-built preview, uploading the HTML report, traces, videos, and screenshots as downloadable artifacts.

### New file: `.github/workflows/e2e.yml`

- **Triggers**: `pull_request` (all branches), `push` to `main`, and `workflow_dispatch` for manual runs.
- **Concurrency**: cancel in-progress runs on the same ref to save minutes.
- **Single job `e2e`** on `ubuntu-latest`, ~20 min timeout.

Steps:
1. `actions/checkout@v4`
2. `oven-sh/setup-bun@v2` (matches local toolchain)
3. Cache Bun install + Playwright browsers (`~/.cache/ms-playwright`) keyed on `bun.lockb`.
4. `bun install --frozen-lockfile`
5. `bunx playwright install --with-deps chromium` (only Chromium — matches `playwright.config.ts`).
6. **Build & serve**: `bun run build`, then start `bunx vite preview --port 8080 --host` in background; wait for `http://localhost:8080` with a poll loop (max ~60s).
7. **Seed auth fixture**: `e2e/fixtures/storageState.json` is gitignored, so CI can't reuse a real session. Two options handled by the workflow:
   - Write an empty storage-state stub (`{ "cookies": [], "origins": [] }`) so Playwright config loads cleanly.
   - Skip auth-gated specs in CI via Playwright's `grep-invert` using a new `@auth` tag (see "Spec tagging" below). Public specs (landing, auth page, responsive at public routes) still run. A follow-up can wire a service-account login via repo secrets.
8. `bunx playwright test --reporter=html,list` with `PLAYWRIGHT_BASE_URL=http://localhost:8080` and `CI=true` (enables retries=2 already configured).
9. **Always-run upload steps** (`if: always()`):
   - `actions/upload-artifact@v4` → `playwright-report/` (retain 14 days)
   - `actions/upload-artifact@v4` → `test-results/` (traces, videos, screenshots; retain 7 days)
10. Optional PR comment via `daun/playwright-report-summary@v3` to surface pass/fail counts inline.

### Spec tagging (small edit to existing specs)

Most specs assume a logged-in session. To keep CI green without leaking credentials, add a `@auth` tag to the `test.describe` block of every spec that requires the session fixture:

- `dashboard`, `reconciliations`, `reconciliation-engine`, `exceptions`, `exceptions-drilldown`, `copilot`, `ai-learning`, `whats-changed`, `risk-heatmap`, `board-pack`, `upload`, `audit`, `team-settings`, `navigation`, `responsive` (the `/app` parts).
- Leave untagged: `auth.spec.ts` (covers sign-out → `/auth`), and a small public-route slice of `responsive`.

CI runs: `bunx playwright test --grep-invert @auth`.
Local devs run the full suite as today (no flag).

### Optional secrets-driven auth job (documented, off by default)

Add a commented second job `e2e-auth` gated on `secrets.E2E_USER_EMAIL` / `E2E_USER_PASSWORD` being present. When enabled later, it runs `bun run e2e/scripts/capture-auth.ts` headlessly (a tiny tweak to the script to accept env creds) before executing the full suite. Not enabled in this change — just scaffolded with comments so the user can flip it on by adding repo secrets.

### Doc updates

- `e2e/README.md`: add a "Running in CI" section explaining the `@auth` tag, how to view the uploaded HTML report from the PR's Checks tab, and how to enable the auth-gated job via secrets.

### Out of scope

- Cross-browser matrix (Firefox/WebKit).
- Visual regression / Percy.
- Deploying preview environments per PR.
- Auto-merging or required-status configuration (user can mark the check required in branch protection).

### Files touched

- **New**: `.github/workflows/e2e.yml`
- **Edited**: each `e2e/*.spec.ts` that requires auth — add `{ tag: '@auth' }` to the top-level `test.describe`. No logic changes.
- **Edited**: `e2e/README.md` — CI section.
