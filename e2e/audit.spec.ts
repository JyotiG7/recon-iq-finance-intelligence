import { test, expect } from "@playwright/test";

test("audit trail loads", async ({ page }) => {
  await page.goto("/audit");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
});
