import type { Dataset } from "@/lib/recon/types";

/**
 * Resolve the currency to display for a reconciliation following the
 * project-wide precedence rule:
 *
 *   1. Currency detected on the staged data sheet(s) — first row that
 *      carries a `currency` field wins.
   *   2. The currency stored on the reconciliation record.
   *   3. The organisation's configured default currency.
 *   4. Caller-supplied fallback (defaults to "—").
 *
 * Keeping this in one place so ReconScopeBar, KPI cards, breakdown charts
 * and tables all stay consistent.
 */
export function resolveCurrency(opts: {
  sourceA?: Pick<Dataset, "rows"> | null;
  sourceB?: Pick<Dataset, "rows"> | null;
  orgDefault?: string | null;
  reconDefault?: string | null;
  fallback?: string;
}): string {
  const { sourceA, sourceB, orgDefault, reconDefault, fallback = "—" } = opts;
  const rows = [...(sourceA?.rows ?? []), ...(sourceB?.rows ?? [])];
  for (const r of rows) {
    if (r.currency) return r.currency;
  }
  return reconDefault || orgDefault || fallback;
}
