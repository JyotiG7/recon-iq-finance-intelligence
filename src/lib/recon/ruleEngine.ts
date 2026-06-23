import type { Transaction } from "@/lib/types";
import { refSimilarity, amountCloseness, dateProximity } from "@/lib/recon/similarity";
import type { MatchRule, RulePriority } from "@/lib/stores/matchRules";

/**
 * Deterministic-first, AI-assisted rule execution engine.
 *
 * Pipeline:
 *  1. Order rules by priority (high → low) and enabled flag
 *  2. For each rule, generate candidate (a, b) pairs that satisfy the rule's
 *     scope and hard gates (amount tolerance + date window)
 *  3. Score each candidate on 4 axes: reference, amount, date, entity
 *  4. Select the best b for each a (greedy, by composite score)
 *  5. Emit a Result with the rule used and a 0–100 confidence
 */

export interface ExecInput {
  rule: MatchRule;
  refSim: number; // 0-1
  amtSim: number;
  dateSim: number;
  entitySim: number;
}

export interface TraceSignal {
  label: string;
  detail: string;
  score: number; // 0-100
  weight: number; // 0-1
  contribution: number; // 0-100
}

export interface MatchTrace {
  rulePriority: RulePriority | null;
  ruleScope: MatchRule["scope"] | null;
  ruleScopeTarget?: string;
  threshold: number; // 0-100 acceptance threshold for this rule type
  weights: { ref: number; amt: number; date: number; ent: number };
  transformations: {
    op: string;
    aRaw: string;
    aOut: string;
    bRaw: string;
    bOut: string;
  }[];
  signals: TraceSignal[];
  gates: { label: string; passed: boolean; detail: string }[];
  candidatesEvaluated: number;
  competingCandidates: { bId: string; bRef: string; composite: number }[];
}

export interface ExecResult {
  a: Transaction;
  b: Transaction | null;
  ruleId: string | null;
  ruleName: string | null;
  ruleType: MatchRule["type"] | null;
  confidence: number; // 0-100
  scores: {
    reference: number;
    amount: number;
    date: number;
    entity: number;
  };
  reason: string;
  trace: MatchTrace;
}

export interface ExecSummary {
  results: ExecResult[];
  matched: number;
  unmatched: number;
  avgConfidence: number;
  byRule: { ruleId: string; ruleName: string; hits: number; avgConfidence: number }[];
}

const PRIORITY_ORDER: Record<RulePriority, number> = { high: 0, medium: 1, low: 2 };

// Per rule type, weights for the 4 score axes (sum = 1)
const WEIGHTS: Record<MatchRule["type"], { ref: number; amt: number; date: number; ent: number }> = {
  exact:          { ref: 0.55, amt: 0.30, date: 0.10, ent: 0.05 },
  transformation: { ref: 0.40, amt: 0.35, date: 0.15, ent: 0.10 },
  tolerance:      { ref: 0.20, amt: 0.50, date: 0.20, ent: 0.10 },
  aggregation:    { ref: 0.30, amt: 0.40, date: 0.20, ent: 0.10 },
  net_amount:     { ref: 0.20, amt: 0.55, date: 0.15, ent: 0.10 },
  dr_vs_cr:       { ref: 0.15, amt: 0.60, date: 0.15, ent: 0.10 },
};

const ACCEPT_THRESHOLD: Record<MatchRule["type"], number> = {
  exact: 0.92,
  transformation: 0.78,
  tolerance: 0.70,
  aggregation: 0.65,
  net_amount: 0.72,
  dr_vs_cr: 0.70,
};

function transformRef(raw: string, logic?: string): string {
  if (!raw) return "";
  let out = raw;
  if (!logic) return out.toLowerCase();
  // Supported micro-DSL: comma/semicolon-separated ops
  const ops = logic.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
  for (const op of ops) {
    if (op.toLowerCase().startsWith("strip_prefix:")) {
      const prefixes = op.split(":")[1].split(/[,\\s]+/).filter(Boolean);
      for (const p of prefixes) {
        if (out.toLowerCase().startsWith(p.toLowerCase())) {
          out = out.slice(p.length);
          break;
        }
      }
    } else if (op.toLowerCase() === "uppercase") out = out.toUpperCase();
    else if (op.toLowerCase() === "lowercase") out = out.toLowerCase();
    else if (op.toLowerCase() === "trim") out = out.trim();
    else if (op.toLowerCase() === "digits_only") out = out.replace(/\D+/g, "");
    // Other tokens treated as patterns - ignored at runtime, kept for documentation
  }
  return out.trim().toLowerCase();
}

function inScope(rule: MatchRule, tx: Transaction, entityCode?: string): boolean {
  // Entity filter
  if (rule.conditions.entities?.length && entityCode) {
    if (!rule.conditions.entities.includes(entityCode as never)) return false;
  }
  // Vendor / account scope - heuristic match against party
  if (rule.scope === "vendor" && rule.scopeTarget) {
    if (!tx.party?.toLowerCase().includes(rule.scopeTarget.toLowerCase())) return false;
  }
  if (rule.scope === "account" && rule.scopeTarget) {
    const t = rule.scopeTarget.toLowerCase();
    if (!tx.description?.toLowerCase().includes(t) && !tx.reference?.toLowerCase().includes(t)) {
      return false;
    }
  }
  return true;
}

function passesGates(rule: MatchRule, a: Transaction, b: Transaction): boolean {
  const tol = rule.conditions.amountTolerance ?? 0;

  // Sign-aware amount gate for Dr vs Cr: |a| ≈ |b| AND opposite signs.
  if (rule.type === "dr_vs_cr") {
    if (a.amount === 0 || b.amount === 0) return false;
    if (Math.sign(a.amount) === Math.sign(b.amount)) return false;
    const diff = Math.abs(Math.abs(a.amount) - Math.abs(b.amount));
    if (diff > Math.max(tol, 0.01)) return false;
  } else if (rule.type === "net_amount") {
    // Net amount: AI nets Dr & Cr; pair compares absolute nets either direction.
    const diff = Math.abs(Math.abs(a.amount) - Math.abs(b.amount));
    if (diff > Math.max(tol, 0.01)) return false;
  } else if (rule.type === "exact") {
    if (Math.abs(a.amount - b.amount) > 0) return false;
  } else if (rule.type !== "aggregation") {
    if (tol === 0) {
      if (Math.abs(a.amount - b.amount) > 0.01) return false;
    } else if (Math.abs(a.amount - b.amount) > tol) return false;
  }

  const win = rule.conditions.dateWindowDays ?? 0;
  if (win > 0) {
    const days = Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 86400000;
    if (days > win) return false;
  }
  return true;
}

function amountDiffForRule(rule: MatchRule, a: Transaction, b: Transaction): number {
  if (rule.type === "dr_vs_cr" || rule.type === "net_amount") {
    return Math.abs(Math.abs(a.amount) - Math.abs(b.amount));
  }
  return Math.abs(a.amount - b.amount);
}

function scorePair(rule: MatchRule, a: Transaction, b: Transaction, entityA?: string, entityB?: string) {
  const refA = transformRef(a.reference || a.normalizedRef, rule.conditions.referenceLogic);
  const refB = transformRef(b.reference || b.normalizedRef, rule.conditions.referenceLogic);
  const reference = refSimilarity(refA, refB);
  // For Dr vs Cr & Net Amount, score amount on absolute values so sign flips don't punish.
  const amount =
    rule.type === "dr_vs_cr" || rule.type === "net_amount"
      ? amountCloseness(Math.abs(a.amount), Math.abs(b.amount))
      : amountCloseness(a.amount, b.amount);
  const date = dateProximity(a.date, b.date, rule.conditions.dateWindowDays || 7);
  const entity = entityA && entityB ? (entityA === entityB ? 1 : 0) : 1;
  const w = WEIGHTS[rule.type];
  const composite = reference * w.ref + amount * w.amt + date * w.date + entity * w.ent;
  return { reference, amount, date, entity, composite };
}


export interface RunOptions {
  /** Optional entity code per transaction id, used for entity scoring/filter */
  entityOf?: (tx: Transaction) => string | undefined;
}

function buildTrace(
  rule: MatchRule,
  a: Transaction,
  b: Transaction,
  scores: { reference: number; amount: number; date: number; entity: number; composite: number },
  candidatesEvaluated: number,
  competing: { bId: string; bRef: string; composite: number }[],
): MatchTrace {
  const w = WEIGHTS[rule.type];
  const transformations: MatchTrace["transformations"] = [];
  const logic = rule.conditions.referenceLogic;
  if (logic) {
    const aRaw = a.reference || a.normalizedRef || "";
    const bRaw = b.reference || b.normalizedRef || "";
    transformations.push({
      op: logic,
      aRaw,
      aOut: transformRef(aRaw, logic),
      bRaw,
      bOut: transformRef(bRaw, logic),
    });
  }
  const tol = rule.conditions.amountTolerance ?? 0;
  const win = rule.conditions.dateWindowDays ?? 0;
  const dayDiff = Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 86400000;
  const amtDiff = amountDiffForRule(rule, a, b);
  const gates: MatchTrace["gates"] = [
    {
      label: "Amount tolerance",
      passed: rule.type === "exact" ? amtDiff === 0 : amtDiff <= Math.max(tol, 0.01),
      detail: `Δ $${amtDiff.toFixed(2)} ≤ $${tol.toFixed(2)}`,
    },
    {
      label: "Date window",
      passed: win === 0 || dayDiff <= win,
      detail: win > 0 ? `${dayDiff.toFixed(1)}d ≤ ${win}d` : "no constraint",
    },
    {
      label: "Scope",
      passed: true,
      detail: rule.scope === "global" ? "global" : `${rule.scope}: ${rule.scopeTarget ?? "—"}`,
    },
  ];
  const signals: TraceSignal[] = [
    {
      label: "Reference similarity",
      detail: logic ? `transformed via ${logic}` : "raw compare",
      score: Math.round(scores.reference * 100),
      weight: w.ref,
      contribution: Math.round(scores.reference * w.ref * 100),
    },
    {
      label: "Amount closeness",
      detail: `Δ $${amtDiff.toFixed(2)}`,
      score: Math.round(scores.amount * 100),
      weight: w.amt,
      contribution: Math.round(scores.amount * w.amt * 100),
    },
    {
      label: "Date proximity",
      detail: `${dayDiff.toFixed(1)}d apart`,
      score: Math.round(scores.date * 100),
      weight: w.date,
      contribution: Math.round(scores.date * w.date * 100),
    },
    {
      label: "Entity match",
      detail: scores.entity === 1 ? "same entity" : "different entity",
      score: Math.round(scores.entity * 100),
      weight: w.ent,
      contribution: Math.round(scores.entity * w.ent * 100),
    },
  ];
  return {
    rulePriority: rule.priority,
    ruleScope: rule.scope,
    ruleScopeTarget: rule.scopeTarget,
    threshold: Math.round(ACCEPT_THRESHOLD[rule.type] * 100),
    weights: w,
    transformations,
    signals,
    gates,
    candidatesEvaluated,
    competingCandidates: competing.sort((x, y) => y.composite - x.composite).slice(0, 5),
  };
}


export function runRuleEngine(
  rules: MatchRule[],
  sourceA: Transaction[],
  sourceB: Transaction[],
  opts: RunOptions = {},
): ExecSummary {
  const ordered = rules
    .filter((r) => r.enabled)
    .slice()
    .sort((x, y) => PRIORITY_ORDER[x.priority] - PRIORITY_ORDER[y.priority]);

  const usedB = new Set<string>();
  const results: ExecResult[] = [];

  for (const a of sourceA) {
    let chosen: ExecResult | null = null;
    let lastTrace: MatchTrace | null = null;
    let totalEvaluated = 0;
    const allCompeting: { bId: string; bRef: string; composite: number }[] = [];

    for (const rule of ordered) {
      if (!inScope(rule, a, opts.entityOf?.(a))) continue;

      let bestB: { b: Transaction; scores: ReturnType<typeof scorePair> } | null = null;
      const competing: { bId: string; bRef: string; composite: number }[] = [];

      for (const b of sourceB) {
        if (usedB.has(b.id)) continue;
        if (!inScope(rule, b, opts.entityOf?.(b))) continue;
        if (!passesGates(rule, a, b)) continue;

        totalEvaluated += 1;
        const s = scorePair(rule, a, b, opts.entityOf?.(a), opts.entityOf?.(b));
        competing.push({ bId: b.id, bRef: b.reference, composite: Math.round(s.composite * 100) });
        if (s.composite < ACCEPT_THRESHOLD[rule.type]) continue;
        if (!bestB || s.composite > bestB.scores.composite) bestB = { b, scores: s };
      }
      allCompeting.push(...competing);

      if (bestB) {
        const conf = Math.round(bestB.scores.composite * 100);
        const trace = buildTrace(rule, a, bestB.b, bestB.scores, totalEvaluated, competing);
        chosen = {
          a,
          b: bestB.b,
          ruleId: rule.id,
          ruleName: rule.name,
          ruleType: rule.type,
          confidence: conf,
          scores: {
            reference: Math.round(bestB.scores.reference * 100),
            amount: Math.round(bestB.scores.amount * 100),
            date: Math.round(bestB.scores.date * 100),
            entity: Math.round(bestB.scores.entity * 100),
          },
          reason:
            `Matched by "${rule.name}" (${rule.type}). ` +
            `ref ${(bestB.scores.reference * 100).toFixed(0)}% · ` +
            `amt ${(bestB.scores.amount * 100).toFixed(0)}% · ` +
            `date ${(bestB.scores.date * 100).toFixed(0)}%`,
          trace,
        };
        usedB.add(bestB.b.id);
        break; // higher-priority rule wins; stop scanning
      } else {
        lastTrace = {
          rulePriority: rule.priority,
          ruleScope: rule.scope,
          ruleScopeTarget: rule.scopeTarget,
          threshold: Math.round(ACCEPT_THRESHOLD[rule.type] * 100),
          weights: WEIGHTS[rule.type],
          transformations: [],
          signals: [],
          gates: [],
          candidatesEvaluated: totalEvaluated,
          competingCandidates: competing.sort((x, y) => y.composite - x.composite).slice(0, 5),
        };
      }
    }

    if (!chosen) {
      chosen = {
        a,
        b: null,
        ruleId: null,
        ruleName: null,
        ruleType: null,
        confidence: 0,
        scores: { reference: 0, amount: 0, date: 0, entity: 0 },
        reason: "No rule produced a candidate above acceptance threshold.",
        trace: lastTrace ?? {
          rulePriority: null,
          ruleScope: null,
          threshold: 0,
          weights: { ref: 0, amt: 0, date: 0, ent: 0 },
          transformations: [],
          signals: [],
          gates: [],
          candidatesEvaluated: totalEvaluated,
          competingCandidates: allCompeting.sort((x, y) => y.composite - x.composite).slice(0, 5),
        },
      };
    }
    results.push(chosen);
  }

  const matched = results.filter((r) => r.b).length;
  const avgConfidence = matched
    ? Math.round(results.filter((r) => r.b).reduce((s, r) => s + r.confidence, 0) / matched)
    : 0;

  const ruleAgg = new Map<string, { name: string; hits: number; sum: number }>();
  for (const r of results) {
    if (!r.ruleId) continue;
    const cur = ruleAgg.get(r.ruleId) || { name: r.ruleName!, hits: 0, sum: 0 };
    cur.hits += 1;
    cur.sum += r.confidence;
    ruleAgg.set(r.ruleId, cur);
  }
  const byRule = Array.from(ruleAgg.entries())
    .map(([ruleId, v]) => ({ ruleId, ruleName: v.name, hits: v.hits, avgConfidence: Math.round(v.sum / v.hits) }))
    .sort((x, y) => y.hits - x.hits);

  return { results, matched, unmatched: results.length - matched, avgConfidence, byRule };
}

export function confidenceBand(c: number): "high" | "medium" | "low" | "none" {
  if (c >= 90) return "high";
  if (c >= 70) return "medium";
  if (c > 0) return "low";
  return "none";
}
