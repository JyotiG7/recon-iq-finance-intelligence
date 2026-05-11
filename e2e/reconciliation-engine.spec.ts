import { test, expect } from "@playwright/test";

test("AI match engine page loads", async ({ page }) => {
  await page.goto("/engine");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
});
