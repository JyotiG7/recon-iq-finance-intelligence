import { describe, it, expect } from "vitest";
import { runMatch } from "./match";
import { runRuleEngine } from "./ruleEngine";
import { amountCloseness } from "./similarity";
import type { Dataset, ParsedTxn } from "./types";
import type { MatchRow, Transaction } from "../types";
import type { MatchRule } from "@/lib/stores/matchRules";
import { deriveFactors } from "@/components/recon/MatchFactors";

function txn(over: Partial<ParsedTxn> & { id: string; amount: number }): ParsedTxn {
  return {
    rowIndex: 0,
    reference: over.reference ?? "INV-001",
    normalizedRef: over.normalizedRef ?? over.reference ?? "INV001",
    date: "2025-01-15",
    party: "Acme",
    description: "",
    currency: "USD",
    ...over,
  };
}

function dataset(side: "A" | "B", rows: ParsedTxn[]): Dataset {
  return {
    name: `Source ${side}`,
    side,
    sourceFile: `${side}.csv`,
    headers: ["reference", "date", "amount"],
    rawRowCount: rows.length,
    rows,
    mapping: [],
    issues: [],
    stats: {
      totalRows: rows.length,
      validRows: rows.length,
      errors: 0,
      warnings: 0,
      sumAmount: rows.reduce((s, r) => s + r.amount, 0),
      currencies: ["USD"],
    },
  };
}

const netAmountRule: MatchRule = {
  id: "rule-net-amount-test",
  name: "Net Amount sign-agnostic test",
  type: "net_amount",
  scope: "global",
  priority: "high",
  enabled: true,
  conditions: { amountTolerance: 0.01, dateWindowDays: 7 },
  source: "manual",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("amountCloseness (sign-agnostic Net Amount)", () => {
  it("treats opposite-signed equal magnitudes as a perfect match", () => {
    expect(amountCloseness(-2323, 2323)).toBe(1);
    expect(amountCloseness(2323, -2323)).toBe(1);
  });

  it("still scores unequal magnitudes proportionally", () => {
    expect(amountCloseness(-2323, 2000)).toBeLessThan(1);
    expect(amountCloseness(-2323, 2000)).toBeGreaterThan(0);
  });
});

describe("runMatch — Net Amount sign-agnostic reconciliation", () => {
  it("exact-matches a -2323.00 debit in Source A to a +2323.00 credit in Source B", async () => {
    const a = dataset("A", [
      txn({ id: "a1", reference: "INV-001", normalizedRef: "INV001", amount: -2323.0 }),
    ]);
    const b = dataset("B", [
      txn({ id: "b1", reference: "INV-001", normalizedRef: "INV001", amount: 2323.0 }),
    ]);

    const result = await runMatch(a, b);

    expect(result.stats.exact).toBe(1);
    expect(result.unmatchedA).toHaveLength(0);
    expect(result.unmatchedB).toHaveLength(0);
    expect(result.matches[0].type).toBe("exact");
    expect(result.matches[0].confidence).toBe(100);
    expect(result.matches[0].variance).toBe(0);
  });

  it("fuzzy-matches opposite-signed amounts when references differ but are similar", async () => {
    const a = dataset("A", [
      txn({
        id: "a1",
        reference: "INV-0042-ACME",
        normalizedRef: "INV0042ACME",
        amount: -1500.0,
        date: "2025-01-10",
      }),
    ]);
    const b = dataset("B", [
      txn({
        id: "b1",
        reference: "INV-0042",
        normalizedRef: "INV0042",
        amount: 1500.0,
        date: "2025-01-12",
      }),
    ]);

    const result = await runMatch(a, b);

    expect(result.unmatchedA).toHaveLength(0);
    expect(result.unmatchedB).toHaveLength(0);
    expect(result.matches).toHaveLength(1);
    const m = result.matches[0];
    expect(["fuzzy", "exact"]).toContain(m.type);
    expect(m.variance).toBe(0);
  });

  it("stores zero variance for Net Amount rule matches with opposite signs", async () => {
    const a = dataset("A", [
      txn({ id: "a1", reference: "ROW-1-A", normalizedRef: "ROW1A", amount: -2323.0 }),
    ]);
    const b = dataset("B", [
      txn({ id: "b1", reference: "ROW-1-B", normalizedRef: "ROW1B", amount: 2323.0 }),
    ]);

    const result = await runMatch(a, b, { rules: [netAmountRule] });

    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].ruleName).toBe(netAmountRule.name);
    expect(result.matches[0].variance).toBe(0);
  });
});

function makeTx(over: Partial<Transaction> & { id: string; amount: number; source: "A" | "B" }): Transaction {
  return {
    reference: "INV-001",
    normalizedRef: "INV001",
    date: "2025-01-15",
    party: "Acme",
    description: "",
    currency: "USD",
    ...over,
  };
}

describe("deriveFactors (UI chip) — sign-agnostic Net Amount", () => {
  it("renders Exact for opposite-signed equal magnitudes", () => {
    const match: MatchRow = {
      id: "M-001",
      type: "exact",
      confidence: 100,
      aSide: [makeTx({ id: "a1", amount: -2323, source: "A" })],
      bSide: [makeTx({ id: "b1", amount: 2323, source: "B" })],
      variance: 0,
      reasoning: [],
      features: [],
      status: "auto",
    };
    const amount = deriveFactors(match).find((f) => f.key === "amount")!;
    expect(amount.short).toBe("Exact");
    expect(amount.score).toBe(1);
    expect(amount.tone).toBe("success");
  });
});

describe("runRuleEngine — Net Amount trace", () => {
  it("reports zero amount delta for opposite-signed equal magnitudes", () => {
    const a = makeTx({ id: "a1", reference: "ROW-1-A", normalizedRef: "ROW1A", amount: -2323, source: "A" });
    const b = makeTx({ id: "b1", reference: "ROW-1-B", normalizedRef: "ROW1B", amount: 2323, source: "B" });

    const result = runRuleEngine([netAmountRule], [a], [b]);
    const trace = result.results[0].trace;

    expect(result.matched).toBe(1);
    expect(trace.gates.find((g) => g.label === "Amount tolerance")?.detail).toContain("Δ $0.00");
    expect(trace.signals.find((s) => s.label === "Amount closeness")?.detail).toBe("Δ $0.00");
  });
});

