import { describe, it, expect } from "vitest";
import { resolveCurrency } from "./currency";

const ds = (currency?: string) => ({
  rows: [
    { id: "1", reference: "r", normalizedRef: "r", rowIndex: 0, date: "2026-05-01", amount: 100, party: "p", description: "", currency },
  ],
}) as any;

describe("resolveCurrency precedence", () => {
  it("prefers currency detected on the staged data sheet", () => {
    expect(
      resolveCurrency({
        sourceA: ds("EUR"),
        sourceB: ds("INR"),
        orgDefault: "USD",
        reconDefault: "GBP",
      }),
    ).toBe("EUR");
  });

  it("falls back to recon currency before org default when no staged currency", () => {
    expect(
      resolveCurrency({
        sourceA: ds(),
        sourceB: ds(),
        orgDefault: "EUR",
        reconDefault: "INR",
      }),
    ).toBe("INR");
  });

  it("falls back to org default when no staged data and no recon currency", () => {
    expect(resolveCurrency({ orgDefault: "INR" })).toBe("INR");
  });

  it("uses fallback when nothing is available", () => {
    expect(resolveCurrency({ fallback: "—" })).toBe("—");
  });

  it("scans Source B when Source A has no currency rows", () => {
    expect(
      resolveCurrency({
        sourceA: ds(),
        sourceB: ds("AED"),
        orgDefault: "USD",
      }),
    ).toBe("AED");
  });

  it("ignores empty rows arrays gracefully", () => {
    expect(
      resolveCurrency({
        sourceA: { rows: [] },
        sourceB: null,
        orgDefault: "JPY",
      }),
    ).toBe("JPY");
  });

  // ---- Named regressions (do not remove) -------------------------------
  // The bug kept reappearing: org currency (EUR) was leaking through even
  // though the reconciliation was configured for INR. These tests lock the
  // precedence so a future refactor of resolveCurrency cannot silently
  // re-introduce it.
  it("regression: recon INR must override org EUR when no staged currency", () => {
    expect(
      resolveCurrency({
        sourceA: ds(),
        sourceB: ds(),
        orgDefault: "EUR",
        reconDefault: "INR",
      }),
    ).toBe("INR");
  });

  it("regression: staged EUR still wins over recon INR and org USD", () => {
    expect(
      resolveCurrency({
        sourceA: ds("EUR"),
        sourceB: ds(),
        orgDefault: "USD",
        reconDefault: "INR",
      }),
    ).toBe("EUR");
  });

  it("regression: org EUR is only used when neither staged nor recon currency present", () => {
    expect(resolveCurrency({ orgDefault: "EUR" })).toBe("EUR");
  });

      resolveCurrency({
        sourceA: { rows: [] },
        sourceB: null,
        orgDefault: "JPY",
      }),
    ).toBe("JPY");
  });
});
