import type { Page, Route } from "@playwright/test";

/**
 * Stub the chat-copilot edge function with deterministic JSON per `mode`.
 * For streaming chat we return a plain text body (best-effort; UI handles parse).
 */
export async function stubChatCopilot(page: Page) {
  await page.route(/\/functions\/v1\/chat-copilot(\?|$)/, async (route: Route) => {
    let mode = "chat";
    try {
      const body = route.request().postDataJSON?.();
      if (body?.mode) mode = body.mode;
    } catch { /* ignore */ }

    const payloads: Record<string, unknown> = {
      delta_narrative: { narrative: "TEST narrative — exceptions up 18%, driven by ACME-IN intercompany cutoffs. Recommend tightening AP cutoff window." },
      executive_summary: { summary: "## Test Executive Summary\nClose health is **strong**. Auto-match at 92%. Top exposure is intercompany cutoffs." },
      root_cause: {
        rootCause: "Reference normalization gap on PAY-99* prefix",
        reasoning: "Test reasoning content used by the E2E suite to validate UI rendering paths.",
        confidence: 88,
        recommendedAction: "Add normalization rule for PAY-99* prefix",
        financialImpact: "Material — $1.2M",
        evidence: [{ label: "Reference pattern", detail: "5 of 7 mismatches share PAY-99* prefix" }],
        severity: "high",
      },
      cluster_summary: { summary: "TEST cluster — 6 exceptions across 3 vendors share missing-entry pattern." },
      explain_decision: { explanation: "TEST explanation — engine matched on normalized reference (weight 0.62), amount within 0.5% tolerance, party fuzzy 0.91." },
      learning_narrative: { narrative: "TEST learning — accuracy improved 2.3pp this week from 47 reinforcement signals." },
    };

    if (mode in payloads) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(payloads[mode]),
      });
      return;
    }

    // Default: plain-text streaming chat response
    await route.fulfill({
      status: 200,
      contentType: "text/plain; charset=utf-8",
      body: "TEST chat reply — close readiness is healthy at 73%.",
    });
  });
}

export async function dismissCopilotDock(page: Page) {
  // best-effort — clicks any close button on the floating dock if present
  const close = page.locator('[aria-label="Close copilot"], [aria-label="Minimize copilot"]');
  if (await close.first().isVisible().catch(() => false)) await close.first().click().catch(() => {});
}

export async function expectNoPageErrors(page: Page) {
  const errors: Error[] = [];
  page.on("pageerror", (e) => errors.push(e));
  return () => errors;
}
