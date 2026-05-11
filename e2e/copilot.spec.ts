import { test, expect } from "@playwright/test";
import { stubChatCopilot } from "./utils/seed";

test.beforeEach(async ({ page }) => { await stubChatCopilot(page); });

test("copilot page loads", async ({ page }) => {
  await page.goto("/copilot");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByRole("textbox").first()).toBeVisible();
});

test("user can send a prompt", async ({ page }) => {
  await page.goto("/copilot");
  const input = page.getByRole("textbox").first();
  await input.fill("What is our close readiness?");
  await page.keyboard.press("Enter");
  // user message echoed
  await expect(page.getByText("What is our close readiness?")).toBeVisible();
});
