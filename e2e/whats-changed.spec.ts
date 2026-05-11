import { test, expect } from "@playwright/test";
import { stubChatCopilot } from "./utils/seed";

test.beforeEach(async ({ page }) => { await stubChatCopilot(page); });

test("what changed page renders narrative + metrics", async ({ page }) => {
  await page.goto("/whats-changed");
  await expect(page.getByRole("heading", { name: /What Changed/i })).toBeVisible();
  await expect(page.getByText(/TEST narrative/)).toBeVisible({ timeout: 12_000 });
  await expect(page.getByText(/Open Exceptions/)).toBeVisible();
  await expect(page.getByText(/Avg AI Confidence/)).toBeVisible();
});

test("period toggles re-render", async ({ page }) => {
  await page.goto("/whats-changed");
  await page.getByRole("button", { name: /Month \/ Month/i }).click();
  await expect(page.getByText(/Month over Month/i)).toBeVisible();
  await page.getByRole("button", { name: /Quarter \/ Quarter/i }).click();
  await expect(page.getByText(/Quarter over Quarter/i)).toBeVisible();
});
