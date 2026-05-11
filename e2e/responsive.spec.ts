import { test, expect, devices } from "@playwright/test";
import { stubChatCopilot } from "./utils/seed";

const PAGES = ["/app", "/exceptions", "/risk-heatmap"];
const SIZES = [
  { name: "mobile", w: 375, h: 812 },
  { name: "tablet", w: 768, h: 1024 },
  { name: "desktop", w: 1280, h: 720 },
];

for (const size of SIZES) {
  for (const path of PAGES) {
    test(`${size.name} (${size.w}x${size.h}) — ${path} has no horizontal overflow`, async ({ page }) => {
      await stubChatCopilot(page);
      await page.setViewportSize({ width: size.w, height: size.h });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(2);
    });
  }
}
