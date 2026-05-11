import { test, expect } from "@playwright/test";

// Public, no-auth smoke tests. These run in CI when SKIP_AUTH_SPECS=1
// and ensure the suite always has at least one passing baseline.

// Use a clean context with no storage state so we exercise the unauthenticated experience.
test.use({ storageState: { cookies: [], origins: [] } });

test("landing page renders", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page).toHaveURL(/\/(?:$|\?)/);
  await expect(page.locator("body")).toBeVisible();
  expect(errors, `pageerrors on /: ${errors.join("; ")}`).toEqual([]);
});

test("auth page renders sign-in form", async ({ page }) => {
  await page.goto("/auth");
  await expect(page).toHaveURL(/\/auth/);
  await expect(page.locator("#email")).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
});

test("protected route redirects to /auth when unauthenticated", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/auth/, { timeout: 10_000 });
});
