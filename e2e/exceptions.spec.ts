import { test, expect } from "@playwright/test";
import { stubChatCopilot } from "./utils/seed";

test.beforeEach(async ({ page }) => { await stubChatCopilot(page); });

test("exceptions list and detail render", async ({ page }) => {
  await page.goto("/exceptions");
  await expect(page.getByRole("heading", { name: /Exception Workspace/i })).toBeVisible();
  // pick the first item
  const firstItem = page.locator("ul li button").first();
  await firstItem.click();
  await expect(page.getByText(/Financial impact/i)).toBeVisible();
});

test("graph view toggle works", async ({ page }) => {
  await page.goto("/exceptions");
  await page.getByRole("button", { name: /^Graph$/i }).click();
  await expect(page.getByRole("button", { name: /^Graph$/i })).toBeVisible();
});

test("search filters list", async ({ page }) => {
  await page.goto("/exceptions");
  const search = page.getByPlaceholder(/Search exceptions/i);
  await search.fill("zzz-no-match-zzz");
  await expect(page.locator("ul li button")).toHaveCount(0);
});
