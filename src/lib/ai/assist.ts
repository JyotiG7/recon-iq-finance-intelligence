import type { Transaction } from "@/lib/types";
import type { VendorPattern, DecisionLogEntry } from "@/lib/recon/learning";
import type { MatchRule } from "@/lib/stores/matchRules";
import { refSimilarity, amountCloseness } from "@/lib/recon/similarity";

export type SuggestionKind = "rule" | "match" | "transformation";

export interface AssistSuggestion {
  id: string;
  kind: SuggestionKind;
  title: string;
  rationale: string;
  confidence: number; // 0-100
  evidence: string[];
  /** Payload describing what to apply if user accepts */
  apply:
    | { kind: "rule"; rule: Omit<MatchRule, "id" | "createdAt" | "updatedAt" | "hits"> }
    | { kind: "match"; aId: string; bId: string }
    | { kind: "transformation"; vendor: string; logic: string };
}

interface AssistInput {
  patterns: Record<string, VendorPattern>;
  log: DecisionLogEntry[];
  rules: MatchRule[];
  sourceA: Transaction[];
  sourceB: Transaction[];
}

/* --------------------------- Vendor pattern → rule suggestions --------------------------- */

function vendorRuleSuggestions(input: AssistInput): AssistSuggestion[] {
  const out: AssistSuggestion[] = [];
  const existingScopes = new Set(
    input.rules
      .filter((r) => r.scope === "vendor" && r.scopeTarget)
      .map((r) => r.scopeTarget!.toLowerCase()),
  );

  for (const p of Object.values(input.patterns)) {
    const total = p.accepted + p.rejected;
    if (total < 3) continue;
    if (existingScopes.has(p.label.toLowerCase())) continue;

    const precision = total ? p.accepted / total : 0;
    if (precision < 0.7) continue;

    const transformation = p.transformations[0] || "trim; uppercase";
    const logic =
      transformation.toLowerCase().includes("inv")
        ? "strip_prefix:INV-, INV"
        : transformation.toLowerCase().includes("path")
        ? `strip_prefix:${(p.samples[0]?.raw.split("/")[0] || "")}/`
        : "trim; uppercase";

    out.push({
      id: `sug-rule-${p.vendor.replace(/\s+/g, "-")}`,
      kind: "rule",
      title: `Create vendor rule for ${p.label}`,
      rationale: `Observed ${total} reconciled lines with consistent reference handling (${Math.round(precision * 100)}% accept rate).`,
      confidence: Math.min(98, Math.round(60 + precision * 35 + Math.min(total, 20))),
      evidence: [
        `Format observed: ${p.formats.slice(0, 2).join(", ") || "n/a"}`,
        `Transformation: ${transformation}`,
        `Sample: ${p.samples[0]?.raw || "—"} → ${p.samples[0]?.normalized || "—"}`,
      ],
      apply: {
        kind: "rule",
        rule: {
          name: `${p.label} — learned reference normalization`,
          description: `Auto-suggested from ${total} historical matches (${p.accepted} accepted, ${p.rejected} rejected).`,
          type: "transformation",
          scope: "vendor",
          scopeTarget: p.label,
          priority: precision >= 0.9 ? "high" : "medium",
          enabled: true,
          conditions: { referenceLogic: logic, amountTolerance: 0.5, dateWindowDays: 5 },
          source: "ai_suggested",
        },
      },
    });
  }
  return out;
}

/* --------------------------- Match candidate suggestions --------------------------- */

function candidateMatchSuggestions(input: AssistInput): AssistSuggestion[] {
  const out: AssistSuggestion[] = [];
  const usedB = new Set<string>();
  for (const a of input.sourceA) {
    let best: { b: Transaction; score: number; ref: number; amt: number } | null = null;
    for (const b of input.sourceB) {
      if (usedB.has(b.id)) continue;
      const ref = refSimilarity(a.normalizedRef, b.normalizedRef);
      const amt = amountCloseness(a.amount, b.amount);
      const days = Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 86400000;
      if (days > 14) continue;
      const score = ref * 0.5 + amt * 0.4 + (1 - Math.min(days, 14) / 14) * 0.1;
      if (score < 0.55 || score > 0.88) continue; // skip obvious + skip strong (already auto-matched)
      if (!best || score > best.score) best = { b, score, ref, amt };
    }
    if (best) {
      usedB.add(best.b.id);
      out.push({
        id: `sug-match-${a.id}-${best.b.id}`,
        kind: "match",
        title: `Probable match: ${a.reference} ↔ ${best.b.reference}`,
        rationale: `Reference and amount align across sides; below auto-match threshold but worth a human look.`,
        confidence: Math.round(best.score * 100),
        evidence: [
          `${a.party} · $${a.amount.toLocaleString()} (${a.date})`,
          `${best.b.party} · $${best.b.amount.toLocaleString()} (${best.b.date})`,
          `ref ${(best.ref * 100).toFixed(0)}% · amt ${(best.amt * 100).toFixed(0)}%`,
        ],
        apply: { kind: "match", aId: a.id, bId: best.b.id },
      });
    }
    if (out.length >= 5) break;
  }
  return out;
}

/* --------------------------- Repeated transformation suggestions --------------------------- */

function transformationSuggestions(input: AssistInput): AssistSuggestion[] {
  const counts = new Map<string, number>();
  for (const p of Object.values(input.patterns)) {
    for (const t of p.transformations) {
      counts.set(t, (counts.get(t) || 0) + p.accepted);
    }
  }
  const top = Array.from(counts.entries())
    .filter(([, n]) => n >= 5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2);

  return top.map(([label, n], i) => ({
    id: `sug-tx-${i}`,
    kind: "transformation" as const,
    title: `Promote transformation: ${label}`,
    rationale: `Applied ${n} times across reconciled vendors with positive outcomes.`,
    confidence: Math.min(96, 55 + n * 4),
    evidence: [`${n} reinforcements over the last close cycle`, `Used across multiple vendor scopes`],
    apply: {
      kind: "transformation",
      vendor: "*",
      logic: label.toLowerCase().includes("inv") ? "strip_prefix:INV-" : "trim; uppercase",
    },
  }));
}

export function generateAssistSuggestions(input: AssistInput): AssistSuggestion[] {
  return [
    ...vendorRuleSuggestions(input),
    ...candidateMatchSuggestions(input),
    ...transformationSuggestions(input),
  ].sort((a, b) => b.confidence - a.confidence);
}
