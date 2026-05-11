import { test, expect } from "@playwright/test";

test("risk heatmap grid renders", async ({ page }) => {
  await page.goto("/risk-heatmap");
  await expect(page.getByRole("heading", { name: /Risk Heatmap/i })).toBeVisible();
  // 8 column headers W1..W8
  for (const w of ["W1", "W2", "W8"]) {
    await expect(page.getByRole("columnheader", { name: new RegExp(`^${w}$`) })).toBeVisible();
  }
  await expect(page.getByText(/Forecast/i).first()).toBeVisible();
});

test("dimension toggle changes rows", async ({ page }) => {
  await page.goto("/risk-heatmap");
  await page.getByRole("button", { name: /By Root Cause/i }).click();
  await expect(page.getByText(/missing entry|timing|reference mismatch/i).first()).toBeVisible();
  await page.getByRole("button", { name: /By Priority/i }).click();
  await expect(page.getByText(/critical|high|medium/i).first()).toBeVisible();
});

test("cell popover exposes drill link", async ({ page }) => {
  await page.goto("/risk-heatmap");
  // open the first non-empty cell
  const cells = page.locator("table tbody td button");
  await cells.first().click();
  const drill = page.getByRole("link", { name: /View .*exception/i });
  await expect(drill).toBeVisible();
  const href = await drill.getAttribute("href");
  expect(href).toContain("source=heatmap");
  await drill.click();
  await expect(page).toHaveURL(/\/exceptions\?.*source=heatmap/);
  await expect(page.getByText(/Drilled from Risk Heatmap/i)).toBeVisible();
});
