import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080";

// Specs that require a real authenticated session (storageState.json captured
// from a signed-in browser). Skipped in CI unless E2E credentials are wired up.
const AUTH_SPECS = [
  "**/auth.spec.ts",
  "**/dashboard.spec.ts",
  "**/reconciliations.spec.ts",
  "**/reconciliation-engine.spec.ts",
  "**/exceptions.spec.ts",
  "**/exceptions-drilldown.spec.ts",
  "**/copilot.spec.ts",
  "**/ai-learning.spec.ts",
  "**/whats-changed.spec.ts",
  "**/risk-heatmap.spec.ts",
  "**/board-pack.spec.ts",
  "**/upload.spec.ts",
  "**/audit.spec.ts",
  "**/team-settings.spec.ts",
  "**/navigation.spec.ts",
  "**/responsive.spec.ts",
];

const baseIgnore = ["**/scripts/**", "**/utils/**", "**/fixtures/**"];

export default defineConfig({
  testDir: "./e2e",
  testIgnore: process.env.SKIP_AUTH_SPECS === "1" ? [...baseIgnore, ...AUTH_SPECS] : baseIgnore,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["html", { open: "never" }], ["list"]],
  timeout: 30_000,
  expect: { timeout: 8_000 },
  use: {
    baseURL,
    storageState: "e2e/fixtures/storageState.json",
    trace: "on-first-retry",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
});
