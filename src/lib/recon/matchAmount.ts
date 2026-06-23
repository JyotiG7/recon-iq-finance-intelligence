import type { MatchRow, Transaction } from "@/lib/types";
import type { ParsedTxn } from "@/lib/recon/types";

/**
 * Shared, sign-agnostic amount math for reconciliation match rows.
 *
 * A debit on one side often appears as a credit on the other (e.g. Source A
 * `-2,123` vs Source B `2,123` for the same Net Amount). For match-factor
 * display, variance chips and amount filters we therefore compare magnitudes
 * so opposite-signed equal amounts are treated as an exact match.
 *
 * Note: the raw signed sums are still useful for displaying per-side totals
 * in the table — `signedSum` covers that case.
 */

type AmountTxn = Pick<Transaction, "amount"> | Pick<ParsedTxn, "amount">;

/** Sum of absolute amounts on one side of a match. */
export function absSum(txns: AmountTxn[]): number {
  return txns.reduce((s, t) => s + Math.abs(t.amount || 0), 0);
}

/** Signed sum — only for displaying per-side totals, not for variance. */
export function signedSum(txns: AmountTxn[]): number {
  return txns.reduce((s, t) => s + (t.amount || 0), 0);
}

/**
 * Sign-agnostic variance (Σ|A| − Σ|B|), rounded to 2 dp. Positive means A
 * exceeds B in magnitude; zero means an exact match across sources.
 */
export function matchVariance(m: Pick<MatchRow, "aSide" | "bSide">): number {
  return +(absSum(m.aSide) - absSum(m.bSide)).toFixed(2);
}

/** Absolute delta in currency units between the two magnitudes. */
export function matchAbsDelta(m: Pick<MatchRow, "aSide" | "bSide">): number {
  return Math.abs(matchVariance(m));
}

/** Percentage delta relative to the larger magnitude. 0 when both sides match. */
export function matchDeltaPct(m: Pick<MatchRow, "aSide" | "bSide">): number {
  const aSum = absSum(m.aSide);
  const bSum = absSum(m.bSide);
  const denom = Math.max(aSum, bSum);
  if (denom === 0) return 0;
  return (Math.abs(aSum - bSum) / denom) * 100;
}

/**
 * Whether the two sides are an effective exact match. We treat anything
 * under half a cent as zero so floating-point noise doesn't show as `Δ`.
 */
export function isAmountExact(m: Pick<MatchRow, "aSide" | "bSide">): boolean {
  return matchAbsDelta(m) < 0.005;
}

/** Return a match row with `variance` recomputed sign-agnostically. */
export function withRecalculatedVariance<T extends MatchRow>(m: T): T {
  return { ...m, variance: matchVariance(m) };
}
