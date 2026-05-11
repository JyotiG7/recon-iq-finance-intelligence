import { test, expect } from "@playwright/test";
import { stubChatCopilot } from "./utils/seed";

test.beforeEach(async ({ page }) => { await stubChatCopilot(page); });

test("dashboard renders command center", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: /Financial Close/i })).toBeVisible();
  await expect(page.getByText(/Auto-match rate/i)).toBeVisible();
  await expect(page.getByText(/Open exceptions/i)).toBeVisible();
  await expect(page.getByText(/SLA breaches/i)).toBeVisible();
});

test("intelligence cards link out", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("link", { name: /What changed this week/i }).click();
  await expect(page).toHaveURL(/whats-changed/);
  await page.goto("/app");
  await page.getByRole("link", { name: /Predictive risk heatmap/i }).click();
  await expect(page).toHaveURL(/risk-heatmap/);
});

test("export board pack dialog opens", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: /Export Board Pack/i }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText(/Generate PDF/i)).toBeVisible();
});
