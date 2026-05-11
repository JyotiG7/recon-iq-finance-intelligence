/**
 * Common locator helpers. Most components are not test-id'd — we rely on
 * accessible text/role queries. Centralized here so future testid additions
 * only require changes in one file.
 */
import type { Page, Locator } from "@playwright/test";

export const sidebarLink = (page: Page, label: string): Locator =>
  page.getByRole("link", { name: new RegExp(`^${label}`, "i") });

export const pageHeading = (page: Page, text: string): Locator =>
  page.getByRole("heading", { name: new RegExp(text, "i") }).first();

export const dialog = (page: Page, name: string): Locator =>
  page.getByRole("dialog", { name: new RegExp(name, "i") });
