import { test, expect } from "@playwright/test";

test("drill-down banner shows for heatmap params", async ({ page }) => {
  await page.goto("/exceptions?source=heatmap&entity=ACME-IN&period=W3");
  await expect(page.getByText(/Drilled from Risk Heatmap/i)).toBeVisible();
  await expect(page.getByText(/ACME-IN/)).toBeVisible();
  await expect(page.getByText(/W3/)).toBeVisible();
});

test("clear button removes drill filters", async ({ page }) => {
  await page.goto("/exceptions?source=heatmap&entity=ACME-IN&priority=high");
  await page.getByRole("button", { name: /Clear/i }).click();
  await expect(page).toHaveURL(/\/exceptions(\?$|$)/);
  await expect(page.getByText(/Drilled from Risk Heatmap/i)).toHaveCount(0);
});

test("rootCause + priority drill renders chips", async ({ page }) => {
  await page.goto("/exceptions?source=heatmap&rootCause=missing_entry&priority=critical");
  await expect(page.getByText(/missing entry/i)).toBeVisible();
  await expect(page.getByText(/critical/i).first()).toBeVisible();
});
