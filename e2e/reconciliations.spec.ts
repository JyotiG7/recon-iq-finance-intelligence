import { test, expect } from "@playwright/test";

test("reconciliations list renders", async ({ page }) => {
  await page.goto("/reconciliations");
  await expect(page.getByText(/REC-2611-001/)).toBeVisible();
  await expect(page.getByText(/AR – Top 50 customers/)).toBeVisible();
});

test("playback theater can open if available", async ({ page }) => {
  await page.goto("/reconciliations");
  const playback = page.getByRole("button", { name: /play(back)?/i }).first();
  if (await playback.isVisible().catch(() => false)) {
    await playback.click();
    await expect(page.getByText(/playback|timeline/i).first()).toBeVisible();
  }
});
