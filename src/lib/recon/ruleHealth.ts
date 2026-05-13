import type { MatchRule } from "@/lib/stores/matchRules";
import type { RuleTelemetry } from "@/lib/stores/ruleTelemetry";

export type HealthBand = "excellent" | "healthy" | "watch" | "at_risk" | "unused";

export type FlagKind = "low_accuracy" | "high_override" | "inefficient" | "conflicting" | "stale";

export interface RuleHealth {
  ruleId: string;
  score: number;         // 0-100
  band: HealthBand;
  successRate: number;   // accepts / (accepts+rejects)
  overrideRate: number;  // overrides / uses
  avgConfidence: number; // 0-100
  uses: number;
  flags: { kind: FlagKind; message: string }[];
  /** Suggested weight nudges (purely informational, not auto-applied) */
  weightNudges: { axis: "reference" | "amount" | "date" | "entity"; delta: number; why: string }[];
}

export interface PortfolioHealth {
  overallScore: number;
  totalRules: number;
  healthy: number;
  atRisk: number;
  unused: number;
  flagsByKind: Record<FlagKind, number>;
  conflicts: { a: string; b: string; reason: string }[];
}

const empty = (id: string): RuleTelemetry => ({
  ruleId: id, uses: 0, accepts: 0, rejects: 0, overrides: 0, sumConfidence: 0,
});

function bandFor(score: number, uses: number): HealthBand {
  if (uses === 0) return "unused";
  if (score >= 90) return "excellent";
  if (score >= 75) return "healthy";
  if (score >= 55) return "watch";
  return "at_risk";
}

export function scoreRule(rule: MatchRule, t: RuleTelemetry | undefined): RuleHealth {
  const tel = t || empty(rule.id);
  const decisions = tel.accepts + tel.rejects;
  const successRate = decisions ? tel.accepts / decisions : 0;
  const overrideRate = tel.uses ? tel.overrides / tel.uses : 0;
  const avgConfidence = tel.uses ? tel.sumConfidence / tel.uses : 0;

  // Weighted composite. Hard floor of 30 if rule has zero uses (so it's not "good by default").
  let score = 0;
  if (tel.uses === 0) {
    score = 30;
  } else {
    const usageBoost = Math.min(1, Math.log10(tel.uses + 1) / 3); // 0..1, saturates ~1k uses
    score =
      successRate * 55 +
      (1 - overrideRate) * 20 +
      (avgConfidence / 100) * 15 +
      usageBoost * 10;
  }
  score = Math.round(Math.max(0, Math.min(100, score)));

  const flags: RuleHealth["flags"] = [];
  if (decisions >= 10 && successRate < 0.6) {
    flags.push({ kind: "low_accuracy", message: `Success rate ${(successRate * 100).toFixed(0)}% over ${decisions} decisions.` });
  }
  if (tel.uses >= 10 && overrideRate > 0.25) {
    flags.push({ kind: "high_override", message: `Overridden ${(overrideRate * 100).toFixed(0)}% of the time — humans disagree often.` });
  }
  if (tel.uses === 0) {
    flags.push({ kind: "inefficient", message: "Rule has never matched — consider relaxing conditions or removing." });
  }
  if (tel.uses > 0 && tel.uses < 3 && rule.priority === "high") {
    flags.push({ kind: "inefficient", message: "High-priority rule with very low usage." });
  }

  // Weight nudges: derive from imbalance signals
  const nudges: RuleHealth["weightNudges"] = [];
  if (decisions >= 10 && overrideRate > 0.2 && rule.type !== "exact") {
    nudges.push({ axis: "reference", delta: +0.05, why: "Overrides correlate with reference noise; raise reference weight." });
    nudges.push({ axis: "amount", delta: -0.05, why: "Reduce amount weight to compensate." });
  }
  if (decisions >= 10 && successRate >= 0.9 && rule.type === "tolerance") {
    nudges.push({ axis: "date", delta: +0.05, why: "Date proximity strongly predicts success on this rule." });
  }

  return {
    ruleId: rule.id,
    score,
    band: bandFor(score, tel.uses),
    successRate,
    overrideRate,
    avgConfidence,
    uses: tel.uses,
    flags,
    weightNudges: nudges,
  };
}

export function detectConflicts(rules: MatchRule[]): { a: string; b: string; reason: string }[] {
  const conflicts: { a: string; b: string; reason: string }[] = [];
  const enabled = rules.filter((r) => r.enabled);
  for (let i = 0; i < enabled.length; i++) {
    for (let j = i + 1; j < enabled.length; j++) {
      const a = enabled[i], b = enabled[j];
      if (a.scope !== b.scope) continue;
      if (a.scope !== "global" && a.scopeTarget?.toLowerCase() !== b.scopeTarget?.toLowerCase()) continue;

      // Same logical surface, different settings → potentially overlapping
      const sameRef =
        (a.conditions.referenceLogic || "").toLowerCase() === (b.conditions.referenceLogic || "").toLowerCase();
      const tolDiff = Math.abs((a.conditions.amountTolerance || 0) - (b.conditions.amountTolerance || 0));
      const winDiff = Math.abs((a.conditions.dateWindowDays || 0) - (b.conditions.dateWindowDays || 0));

      if (sameRef && tolDiff < 1 && winDiff <= 2 && a.type === b.type) {
        conflicts.push({
          a: a.id, b: b.id,
          reason: `"${a.name}" and "${b.name}" cover near-identical surface (same scope, similar conditions).`,
        });
      } else if (a.priority !== b.priority && sameRef && a.type !== b.type) {
        conflicts.push({
          a: a.id, b: b.id,
          reason: `"${a.name}" (${a.type}, ${a.priority}) competes with "${b.name}" (${b.type}, ${b.priority}) on the same reference logic.`,
        });
      }
    }
  }
  return conflicts;
}

export function portfolioHealth(rules: MatchRule[], healths: RuleHealth[]): PortfolioHealth {
  const conflicts = detectConflicts(rules);
  const flagsByKind: Record<FlagKind, number> = {
    low_accuracy: 0, high_override: 0, inefficient: 0, conflicting: conflicts.length, stale: 0,
  };
  let weightedSum = 0, weightTotal = 0;
  let healthy = 0, atRisk = 0, unused = 0;
  for (const h of healths) {
    h.flags.forEach((f) => (flagsByKind[f.kind] += 1));
    if (h.band === "healthy" || h.band === "excellent") healthy++;
    if (h.band === "at_risk") atRisk++;
    if (h.band === "unused") unused++;
    const w = Math.max(1, h.uses);
    weightedSum += h.score * w;
    weightTotal += w;
  }
  const overall = weightTotal ? Math.round(weightedSum / weightTotal) : 0;
  return {
    overallScore: overall,
    totalRules: rules.length,
    healthy,
    atRisk,
    unused,
    flagsByKind,
    conflicts,
  };
}

export const BAND_TONE: Record<HealthBand, string> = {
  excellent: "bg-success/15 text-success border-success/30",
  healthy:   "bg-success/10 text-success border-success/20",
  watch:     "bg-warning/15 text-warning border-warning/30",
  at_risk:   "bg-destructive/15 text-destructive border-destructive/30",
  unused:    "bg-muted text-muted-foreground border-border",
};

export const BAND_LABEL: Record<HealthBand, string> = {
  excellent: "Excellent",
  healthy:   "Healthy",
  watch:     "Watch",
  at_risk:   "At risk",
  unused:    "Unused",
};
