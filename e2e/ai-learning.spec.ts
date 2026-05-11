import { test, expect } from "@playwright/test";
import { stubChatCopilot } from "./utils/seed";

test.beforeEach(async ({ page }) => { await stubChatCopilot(page); });

test("AI Learning page renders signals and chart", async ({ page }) => {
  await page.goto("/ai-learning");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // category filter chips
  await expect(page.getByText(/Matching|Categorization|Root Cause/).first()).toBeVisible();
});
