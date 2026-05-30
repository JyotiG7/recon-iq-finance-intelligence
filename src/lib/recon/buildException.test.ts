import { describe, it, expect } from "vitest";
import { buildExceptionFromMatch } from "./buildException";
import { resolveCurrency } from "./currency";
import type { MatchRow, Transaction } from "@/lib/types";

const tx = (id: string, amount: number, currency?: string): Transaction => ({
  id,
  reference: `REF-${id}`,
  normalizedRef: `ref-${id}`,
  date: "2026-05-01",
  amount,
  party: "Acme",
  description: "",
  source: "A",
  currency,
});

const match = (overrides: Partial<MatchRow> = {}): MatchRow => ({
  id: "M-1",
  type: "fuzzy",
  confidence: 0.82,
  aSide: [tx("a1", 1500)],
  bSide: [tx("b1", 1450)],
  variance: 50,
  reasoning: ["ref similar"],
  features: [],
  status: "review",
  ...overrides,
});

describe("buildExceptionFromMatch — currency regression", () => {
  const org = { id: "org-uuid-123", name: "Acme Holdings" };
  const reconItem = { name: "May AR Recon", entity: "org-uuid-123", currency: "INR" } as any;

  it("regression: recon INR overrides org EUR on the resulting exception", () => {
    const reconCurrency = resolveCurrency({
      sourceA: { rows: [] } as any,
      sourceB: { rows: [] } as any,
      orgDefault: "EUR",
      reconDefault: "INR",
    });

    const ex = buildExceptionFromMatch({
      match: match(),
      reconCurrency,
      reconItem,
      org,
      activeReconId: "recon-1",
      roleLabel: "Analyst",
    });

    expect(ex.currency).toBe("INR");
    expect(ex.currency).not.toBe("EUR");
  });

  it("regression: staged USD wins over recon INR and org EUR", () => {
    const reconCurrency = resolveCurrency({
      sourceA: { rows: [{ currency: "USD" } as any] },
      sourceB: { rows: [] } as any,
      orgDefault: "EUR",
      reconDefault: "INR",
    });

    const ex = buildExceptionFromMatch({
      match: match(),
      reconCurrency,
      reconItem,
      org,
      activeReconId: "recon-1",
      roleLabel: "Analyst",
    });

    expect(ex.currency).toBe("USD");
  });

  it("regression: entity resolves to org name (not UUID) when reconItem.entity === org.id", () => {
    const ex = buildExceptionFromMatch({
      match: match(),
      reconCurrency: "INR",
      reconItem,
      org,
      activeReconId: "recon-1",
      roleLabel: "Analyst",
    });

    expect(ex.entity).toBe("Acme Holdings");
    expect(ex.entity).not.toBe("org-uuid-123");
  });

  it("uses provided reconCurrency verbatim — does not silently fall back to org default", () => {
    const ex = buildExceptionFromMatch({
      match: match(),
      reconCurrency: "INR",
      reconItem: { name: "R", entity: "ACME-IN" } as any,
      org: { id: "org-uuid-123", name: "Acme Holdings" },
      activeReconId: "recon-1",
      roleLabel: "Analyst",
    });
    expect(ex.currency).toBe("INR");
  });
});
