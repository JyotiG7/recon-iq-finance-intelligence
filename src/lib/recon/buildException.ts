import type { MatchRow, ExceptionItem, ExceptionPriority, RootCause, Role } from "@/lib/types";

export interface BuildExceptionInput {
  match: MatchRow;
  reconCurrency: string;
  reconItem: { name?: string; entity?: string } | null;
  org: { id?: string; name?: string } | null;
  activeReconId: string | null;
  roleLabel: string;
  role?: Role;
}

/**
 * Pure helper that converts a rejected MatchRow into an ExceptionItem.
 *
 * Extracted from ReconciliationEngine.tsx so the currency + entity-name
 * resolution is unit-testable without rendering the page. The reconCurrency
 * passed in MUST already follow the project-wide precedence rule
 * (staged → recon → org) — see `resolveCurrency`.
 */
export function buildExceptionFromMatch(input: BuildExceptionInput): ExceptionItem {
  const { match: m, reconCurrency, reconItem, org, activeReconId, roleLabel } = input;

  const impact =
    Math.abs(m.variance) ||
    m.aSide.reduce((s, t) => s + Math.abs(t.amount), 0) ||
    m.bSide.reduce((s, t) => s + Math.abs(t.amount), 0);

  const rootCause: RootCause = m.variance !== 0 ? "amount_variance" : "reference_mismatch";
  const priority: ExceptionPriority =
    impact >= 100_000 ? "critical" : impact >= 10_000 ? "high" : impact >= 1_000 ? "medium" : "low";

  const refs = [...m.aSide, ...m.bSide]
    .map((t) => t.reference)
    .filter(Boolean)
    .slice(0, 2)
    .join(" ↔ ");

  const entityName =
    reconItem?.entity === org?.id
      ? org?.name ?? "Organization"
      : reconItem?.entity || org?.name || "Organization";

  return {
    id: `EXC-${m.id}`,
    title: refs ? `Rejected match · ${refs}` : `Rejected match ${m.id}`,
    entity: entityName,
    reconId: activeReconId ?? "",
    reconName: reconItem?.name ?? "Reconciliation",
    rootCause,
    priority,
    status: "open",
    impact,
    currency: reconCurrency,
    ageDays: 0,
    owner: roleLabel,
    assignee: roleLabel,
    aiConfidence: m.confidence,
    suggestion: "Investigate rejected match",
    suggestionDetail:
      m.reasoning?.join(" • ") ||
      "User rejected this AI suggestion — review the underlying transactions and resolve manually.",
    transactions: [...m.aSide, ...m.bSide],
    comments: [],
    approvalChain: [{ level: 1, role: "Analyst", user: roleLabel, status: "pending" }],
    attachments: [],
    createdAt: new Date().toISOString().slice(0, 10),
  };
}
