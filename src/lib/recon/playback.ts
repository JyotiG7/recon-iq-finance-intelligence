import type { ReconciliationSummary, MatchRow } from "@/lib/types";
import { sampleMatches } from "@/lib/mock/data";

export interface PlaybackEvent {
  t: number; // 0..1 timeline position
  type: "scan" | "match_exact" | "match_fuzzy" | "match_one_to_many" | "ai_decision" | "exception" | "rule_learned" | "complete";
  title: string;
  detail: string;
  confidence?: number;
  amount?: number;
  refs?: string[];
  severity: "info" | "good" | "warn" | "danger" | "ai";
}

/**
 * Synthesize a deterministic event timeline from a recon run.
 * Uses sampleMatches + the run summary to build a believable playback stream.
 */
export function buildPlaybackEvents(
  run: ReconciliationSummary,
  options: { includeSeedMatches?: boolean; persistedMatches?: MatchRow[] } = {},
): PlaybackEvent[] {
  const includeSeedMatches = options.includeSeedMatches ?? false;
  const events: PlaybackEvent[] = [];
  const total = run.total;
  const matched = run.matched;
  const exceptions = run.exceptions;

  // Stage 1: scan
  events.push({
    t: 0, type: "scan", severity: "info",
    title: "Loading source datasets",
    detail: `Loaded ${total.toLocaleString()} transactions from sources A and B for ${run.name} (${run.id} · ${run.period}).`,
  });
  events.push({
    t: 0.04, type: "scan", severity: "info",
    title: "Reference normalization",
    detail: "Applied 14 active normalization rules (prefix strip, case fold, payment-id mapping).",
  });
  events.push({
    t: 0.07, type: "ai_decision", severity: "ai",
    title: "AI feature extraction",
    detail: `Extracted reference, amount, party, date, and contextual features for ${Math.max(total, 1).toLocaleString()} candidate pairs.`,
  });

  // Stage 2: matches
  const exactCount = Math.floor(matched * 0.62);
  const fuzzyCount = Math.floor(matched * 0.28);
  const otmCount = matched - exactCount - fuzzyCount;

  // Stream real persisted matches when available (rebuilds the actual run's
  // narrative for old recons). Fall back to demo sample matches only for
  // demo seed runs.
  const streamSource = options.persistedMatches?.length
    ? options.persistedMatches.slice(0, 6)
    : includeSeedMatches
      ? sampleMatches.slice(0, 6)
      : [];
  streamSource.forEach((m, i) => {
    const t = 0.10 + (i / Math.max(streamSource.length, 1)) * 0.55;
    const type = m.type === "exact" ? "match_exact" : m.type === "fuzzy" ? "match_fuzzy" : "match_one_to_many";
    const sev = m.confidence >= 95 ? "good" : m.confidence >= 80 ? "ai" : "warn";
    events.push({
      t,
      type,
      severity: sev,
      title: `Matched ${m.aSide[0]?.reference} ↔ ${m.bSide.map((b) => b.reference).join(" + ")}`,
      detail: (m.reasoning ?? []).join(" · "),
      confidence: m.confidence,
      amount: m.aSide[0]?.amount,
      refs: [m.aSide[0]?.reference ?? "", ...m.bSide.map((b) => b.reference)],
    });
  });

  // Bulk match summaries
  events.push({
    t: 0.28, type: "match_exact", severity: "good",
    title: `${exactCount.toLocaleString()} exact matches`,
    detail: "Reference, amount, and date all matched within tolerance.",
  });
  events.push({
    t: 0.45, type: "match_fuzzy", severity: "ai",
    title: `${fuzzyCount.toLocaleString()} AI fuzzy matches`,
    detail: "Token-set similarity, normalization rules, and amount tolerance applied.",
    confidence: 91,
  });
  if (otmCount > 0) {
    events.push({
      t: 0.55, type: "match_one_to_many", severity: "ai",
      title: `${otmCount.toLocaleString()} one-to-many matches`,
      detail: "Installments and split-payment detection.",
      confidence: 88,
    });
  }
  events.push({
    t: 0.62, type: "rule_learned", severity: "ai",
    title: "Learned new normalization rule",
    detail: "Pattern PAY-99* → INV-* observed in 3 successful matches; promoted to active rule.",
  });

  // Stage 3: exceptions
  for (let i = 0; i < Math.min(exceptions, 5); i++) {
    events.push({
      t: 0.70 + (i / 10),
      type: "exception",
      severity: i === 0 ? "danger" : "warn",
      title: `Exception raised (${i + 1}/${exceptions})`,
      detail: i === 0
        ? "Unidentified credit could not be matched to any open invoice. Routed to triage queue."
        : "Reference mismatch beyond fuzzy threshold; flagged for human review.",
    });
  }

  // Stage 4: complete
  events.push({
    t: 0.96, type: "ai_decision", severity: "ai",
    title: "Run summary generated",
    detail: `Final state: ${matched.toLocaleString()} matched · ${exceptions} exceptions · auto-match rate ${((matched/total)*100).toFixed(1)}%.`,
  });
  events.push({
    t: 1, type: "complete", severity: "good",
    title: "Reconciliation run complete",
    detail: `Status: ${run.status}. Ready for review.`,
  });

  return events.sort((a, b) => a.t - b.t);
}

export interface PlaybackStats {
  matched: number;
  fuzzy: number;
  exceptions: number;
  rulesLearned: number;
  valueReconciled: number;
}

export function computeStatsAt(events: PlaybackEvent[], cursor: number, run: ReconciliationSummary): PlaybackStats {
  const visible = events.filter((e) => e.t <= cursor);
  const matched = Math.round(run.matched * Math.min(1, cursor * 1.4));
  const fuzzy = Math.round(matched * 0.28);
  const exceptions = visible.filter((e) => e.type === "exception").length;
  const rulesLearned = visible.filter((e) => e.type === "rule_learned").length;
  const valueReconciled = run.value * Math.min(1, cursor * 1.4);
  return { matched, fuzzy, exceptions, rulesLearned, valueReconciled };
}
