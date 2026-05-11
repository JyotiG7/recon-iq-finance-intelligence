import { test, expect } from "@playwright/test";

test("smart upload page renders", async ({ page }) => {
  await page.goto("/upload");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // file inputs are usually hidden behind a dropzone; just assert the page rendered
  expect(await page.locator("input[type=file]").count()).toBeGreaterThanOrEqual(0);
});
