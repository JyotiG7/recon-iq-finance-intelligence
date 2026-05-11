import { test, expect } from "@playwright/test";
import { stubChatCopilot } from "./utils/seed";

const ROUTES = [
  { path: "/app", label: "Close Dashboard" },
  { path: "/reconciliations", label: "Reconciliations" },
  { path: "/engine", label: "AI Match Engine" },
  { path: "/exceptions", label: "Exceptions" },
  { path: "/upload", label: "Smart Upload" },
  { path: "/audit", label: "Audit Trail" },
  { path: "/team", label: "Team" },
  { path: "/copilot", label: "AI Copilot" },
  { path: "/ai-learning", label: "AI Learning" },
  { path: "/whats-changed", label: "What Changed?" },
  { path: "/risk-heatmap", label: "Risk Heatmap" },
  { path: "/settings", label: "Settings" },
];

test("sidebar groups render", async ({ page }) => {
  await stubChatCopilot(page);
  await page.goto("/app");
  for (const g of ["Workspace", "Reconciliation", "Governance", "Intelligence", "System"]) {
    await expect(page.getByText(new RegExp(`^${g}$`, "i")).first()).toBeVisible();
  }
});

for (const r of ROUTES) {
  test(`navigates to ${r.path} without page errors`, async ({ page }) => {
    await stubChatCopilot(page);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(r.path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(errors, `runtime errors on ${r.path}: ${errors.join(" | ")}`).toEqual([]);
  });
}
