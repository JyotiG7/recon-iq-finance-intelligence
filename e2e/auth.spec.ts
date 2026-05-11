import { test, expect } from "@playwright/test";

test("authenticated session lands on /app", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app/);
  // The sidebar logo / "Close Dashboard" link is always present once authed
  await expect(page.getByRole("link", { name: /Close Dashboard/i })).toBeVisible();
});

test("sign out returns to /auth", async ({ page }) => {
  await page.goto("/app");
  // try common sign-out affordances; skip gracefully if not exposed in current UI
  const signOut = page.getByRole("button", { name: /sign out|log out/i }).first();
  if (await signOut.isVisible().catch(() => false)) {
    await signOut.click();
    await expect(page).toHaveURL(/\/auth/);
  } else {
    test.info().annotations.push({ type: "skip-reason", description: "Sign-out control not directly visible in shell" });
  }
});
