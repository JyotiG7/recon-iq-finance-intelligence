import { test, expect } from "@playwright/test";
import { stubChatCopilot } from "./utils/seed";

test.beforeEach(async ({ page }) => { await stubChatCopilot(page); });

test("export board pack downloads a PDF", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: /Export Board Pack/i }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Generate PDF/i }).click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/^ReconIQ-BoardPack-.*\.pdf$/);
  const path = await download.path();
  const fs = await import("node:fs");
  const size = fs.statSync(path!).size;
  expect(size).toBeGreaterThan(5_000);
});
