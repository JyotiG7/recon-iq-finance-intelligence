import { test, expect } from "@playwright/test";

test("team page renders", async ({ page }) => {
  await page.goto("/team");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
});

test("settings page renders", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
});
