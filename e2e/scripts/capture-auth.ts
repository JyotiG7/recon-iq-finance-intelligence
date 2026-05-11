/**
 * Capture an authenticated session into e2e/fixtures/storageState.json.
 *
 * Usage:
 *   bun run e2e/scripts/capture-auth.ts            # uses http://localhost:8080
 *   PLAYWRIGHT_BASE_URL=https://your.lovable.app bun run e2e/scripts/capture-auth.ts
 *
 * The script opens a browser, navigates to /auth, and waits for you to sign in
 * (Google or email/password). Once you land on /app it saves the storage state.
 */
import { chromium } from "playwright";
import * as path from "node:path";
import * as fs from "node:fs";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080";
const out = path.resolve(__dirname, "..", "fixtures", "storageState.json");

async function main() {
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;
  const headless = !!email && !!password; // headless when creds provided (CI)

  const browser = await chromium.launch({ headless });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${baseURL}/auth`);

  if (email && password) {
    console.log(`🔐 Signing in headlessly as ${email}…`);
    await page.fill("#email", email);
    await page.fill("#password", password);
    await page.getByRole("button", { name: /^sign in$/i }).click();
  } else {
    console.log("\n👉 Sign in inside the opened browser. The script will save the session once you land on /app.\n");
  }

  await page.waitForURL(/\/app(\b|\/|$)/, { timeout: 5 * 60_000 });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await ctx.storageState({ path: out });
  console.log(`✅ Saved storage state to ${out}`);
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
