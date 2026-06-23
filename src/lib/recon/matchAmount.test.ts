import { describe, it, expect } from "vitest";
import {
  absSum,
  signedSum,
  matchVariance,
  matchAbsDelta,
  matchDeltaPct,
  isAmountExact,
  withRecalculatedVariance,
} from "./matchAmount";
import { deriveFactors } from "@/components/recon/MatchFactors";
import type { MatchRow, Transaction } from "@/lib/types";

function tx(side: "A" | "B", amount: number, over: Partial<Transaction> = {}): Transaction {
  return {
    id: `${side}-${amount}`,
    reference: "Inv20101A",
    normalizedRef: "20101",
    date: "2026-05-15",
    amount,
    party: "ABC International",
    description: "",
    source: side,
    ...over,
  };
}

function match(aAmt: number, bAmt: number, variance = -9999): MatchRow {
  return {
    id: "M-001",
    type: "fuzzy",
    confidence: 68,
    aSide: [tx("A", aAmt)],
    bSide: [tx("B", bAmt)],
    variance, // intentionally stale to prove recalculation
    reasoning: [],
    features: [],
    status: "review",
  };
}

describe("matchAmount helpers — screenshot regression", () => {
  it("treats Source A -2123 vs Source B 2123 as Exact", () => {
    const m = match(-2123, 2123, -4246);
    expect(absSum(m.aSide)).toBe(2123);
    expect(absSum(m.bSide)).toBe(2123);
    expect(matchVariance(m)).toBe(0);
    expect(matchAbsDelta(m)).toBe(0);
    expect(matchDeltaPct(m)).toBe(0);
    expect(isAmountExact(m)).toBe(true);
  });

  it("withRecalculatedVariance overwrites a stale signed variance", () => {
    const stale = match(-2123, 2123, -4246);
    const refreshed = withRecalculatedVariance(stale);
    expect(stale.variance).toBe(-4246); // unchanged on the input
    expect(refreshed.variance).toBe(0);
  });

  it("signedSum preserves sign for per-side totals", () => {
    const m = match(-2123, 2123);
    expect(signedSum(m.aSide)).toBe(-2123);
    expect(signedSum(m.bSide)).toBe(2123);
  });

  it("non-exact magnitudes still report a positive percent delta", () => {
    const m = match(-2000, 2200);
    expect(isAmountExact(m)).toBe(false);
    expect(matchAbsDelta(m)).toBeCloseTo(200, 5);
    expect(matchDeltaPct(m)).toBeCloseTo(200 / 2200 * 100, 5);
  });

  it("MatchFactors amount chip renders 'Exact' for opposite-signed equal amounts", () => {
    const m = match(-2123, 2123, -4246);
    const amt = deriveFactors(m).find((f) => f.key === "amount");
    expect(amt).toBeDefined();
    expect(amt!.short).toBe("Exact");
    expect(amt!.tone).toBe("success");
    expect(amt!.score).toBe(1);
  });
});
