import type { MatchRow, MatchType, Transaction } from "../types";
import type { Dataset, MatchRunResult, ParsedTxn } from "./types";
import { amountCloseness, dateProximity, refSimilarity, tokenJaccard } from "./similarity";
import { runRuleEngine } from "./ruleEngine";
import type { MatchRule } from "@/lib/stores/matchRules";

const W_REF = 0.45;
const W_AMT = 0.35;
const W_DATE = 0.15;
const W_PARTY = 0.05;

function toTxn(p: ParsedTxn, side: "A" | "B"): Transaction {
  return {
    id: p.id,
    reference: p.reference,
    normalizedRef: p.normalizedRef,
    date: p.date,
    amount: p.amount,
    party: p.party,
    description: p.description,
    source: side,
    currency: p.currency,
  };
}

interface ScoredPair {
  a: ParsedTxn;
  b: ParsedTxn;
  refSim: number;
  amtSim: number;
  dateSim: number;
  partySim: number;
  score: number;
}

function scorePair(a: ParsedTxn, b: ParsedTxn): ScoredPair {
  const refSim = refSimilarity(a.normalizedRef, b.normalizedRef);
  const amtSim = amountCloseness(a.amount, b.amount);
  const dateSim = dateProximity(a.date, b.date, 7);
  const partySim = tokenJaccard(a.party, b.party);
  const score = refSim * W_REF + amtSim * W_AMT + dateSim * W_DATE + partySim * W_PARTY;
  return { a, b, refSim, amtSim, dateSim, partySim, score };
}

export interface RunMatchOptions {
  amountTolerance?: number; // absolute
  onPhase?: (phase: number, label: string) => void;
  /** User-defined Rule Engine rules. When provided, a deterministic rule pass
   * runs before the built-in exact/many/fuzzy passes. */
  rules?: MatchRule[];
  /** Optional entity resolver for rule-engine entity scoring/filtering. */
  entityOf?: (tx: Transaction) => string | undefined;
  /** Invoked once after the rule pass with per-rule hit counts. */
  onRuleHits?: (hits: Record<string, number>) => void;
}

const PHASES = [
  "Parsing files",
  "Normalizing references",
  "Applying user rules",
  "Exact match pass",
  "AI fuzzy match",
  "Confidence scoring",
];

function ruleTypeToMatchType(t: MatchRule["type"]): MatchType {
  if (t === "exact") return "exact";
  if (t === "aggregation") return "many_to_many";
  return "fuzzy";
}

function varianceForRule(aAmount: number, bAmount: number, ruleType?: MatchRule["type"] | null): number {
  if (ruleType === "net_amount" || ruleType === "dr_vs_cr") {
    return Math.abs(aAmount) - Math.abs(bAmount);
  }
  return aAmount - bAmount;
}

export async function runMatch(
  sourceA: Dataset,
  sourceB: Dataset,
  opts: RunMatchOptions = {},
): Promise<MatchRunResult> {
  const tol = opts.amountTolerance ?? 0.01;
  const phase = async (i: number) => {
    opts.onPhase?.(i, PHASES[i]);
    await new Promise((r) => setTimeout(r, 500));
  };

  await phase(0);
  await phase(1);

  const matches: MatchRow[] = [];
  let mid = 1;
  const usedA = new Set<string>();
  const usedB = new Set<string>();
  const aById = new Map(sourceA.rows.map((r) => [r.id, r] as const));
  const bById = new Map(sourceB.rows.map((r) => [r.id, r] as const));

  // ============ User rule pass ============
  await phase(2);
  const enabledRules = (opts.rules ?? []).filter((r) => r.enabled);
  if (enabledRules.length) {
    const txA = sourceA.rows.map((p) => toTxn(p, "A"));
    const txB = sourceB.rows.map((p) => toTxn(p, "B"));
    const summary = runRuleEngine(enabledRules, txA, txB, { entityOf: opts.entityOf });
    const hits: Record<string, number> = {};
    for (const r of summary.results) {
      if (!r.b || !r.ruleId) continue;
      const a = aById.get(r.a.id);
      const b = bById.get(r.b.id);
      if (!a || !b || usedA.has(a.id) || usedB.has(b.id)) continue;
      usedA.add(a.id);
      usedB.add(b.id);
      hits[r.ruleId] = (hits[r.ruleId] ?? 0) + 1;
      const variance = varianceForRule(a.amount, b.amount, r.ruleType);
      const row = buildMatch(
        `M-${pad(mid++)}`,
        ruleTypeToMatchType(r.ruleType ?? "exact"),
        r.confidence,
        [a],
        [b],
        variance,
        [
          `Matched by rule "${r.ruleName}" (${r.ruleType})`,
          r.reason,
          ...r.trace.transformations.map(
            (t) => `Transform ${t.op}: ${t.aRaw} → ${t.aOut} · ${t.bRaw} → ${t.bOut}`,
          ),
        ],
        r.trace.signals.map((s) => ({
          label: s.label,
          weight: s.weight,
          value: `${s.score}%`,
        })),
      );
      row.ruleId = r.ruleId;
      row.ruleName = r.ruleName ?? undefined;
      matches.push(row);
    }
    if (Object.keys(hits).length) opts.onRuleHits?.(hits);
  }

  // ============ Exact pass ============
  await phase(3);
  const aByKey = new Map<string, ParsedTxn[]>();
  for (const a of sourceA.rows) {
    // Sign-agnostic amount key so -2323.00 (A) matches 2323.00 (B).
    const key = `${a.normalizedRef}|${Math.abs(a.amount).toFixed(2)}`;
    (aByKey.get(key) ?? aByKey.set(key, []).get(key)!).push(a);
  }
  for (const b of sourceB.rows) {
    const key = `${b.normalizedRef}|${Math.abs(b.amount).toFixed(2)}`;
    const candidates = aByKey.get(key);
    if (!candidates) continue;
    const a = candidates.find((x) => !usedA.has(x.id));
    if (!a || usedB.has(b.id)) continue;
    usedA.add(a.id); usedB.add(b.id);
    const variance = +(Math.abs(a.amount) - Math.abs(b.amount)).toFixed(2);
    matches.push(buildMatch(`M-${pad(mid++)}`, "exact", 100, [a], [b], variance,
      [
        `Reference identical after normalization (${a.normalizedRef})`,
        `Amount exact match (|${a.amount.toFixed(2)}| = |${b.amount.toFixed(2)}|)`,
        `Date Δ ${dayDiff(a.date, b.date)} day(s)`,
      ],
      [
        { label: "Reference", weight: 0.5, value: `${a.reference} → ${a.normalizedRef}` },
        { label: "Amount", weight: 0.4, value: Math.abs(a.amount).toFixed(2) },
        { label: "Date Δ", weight: 0.1, value: `${dayDiff(a.date, b.date)}d` },
      ],
    ));
  }


  // ============ Many-to-* pass (subset sums on remaining, by normalizedRef root) ============
  const remainingA1 = sourceA.rows.filter((x) => !usedA.has(x.id));
  const remainingB1 = sourceB.rows.filter((x) => !usedB.has(x.id));

  // Group both sides by normalizedRef
  const groupBy = (rows: ParsedTxn[]) => {
    const map = new Map<string, ParsedTxn[]>();
    rows.forEach((r) => (map.get(r.normalizedRef) ?? map.set(r.normalizedRef, []).get(r.normalizedRef)!).push(r));
    return map;
  };
  const aGroups = groupBy(remainingA1);
  const bGroups = groupBy(remainingB1);

  for (const [ref, aRows] of aGroups) {
    const bRows = bGroups.get(ref);
    if (!bRows || (aRows.length === 1 && bRows.length === 1)) continue;
    // Try subset-sum within size limits
    const aAvail = aRows.filter((x) => !usedA.has(x.id)).slice(0, 6);
    const bAvail = bRows.filter((x) => !usedB.has(x.id)).slice(0, 6);
    if (!aAvail.length || !bAvail.length) continue;
    const found = findGroupMatch(aAvail, bAvail, tol);
    if (!found) continue;
    found.aGroup.forEach((x) => usedA.add(x.id));
    found.bGroup.forEach((x) => usedB.add(x.id));
    const type: MatchType =
      found.aGroup.length === 1 && found.bGroup.length > 1 ? "one_to_many" :
      found.aGroup.length > 1 && found.bGroup.length === 1 ? "many_to_one" : "many_to_many";
    const sumA = found.aGroup.reduce((s, x) => s + Math.abs(x.amount), 0);
    const sumB = found.bGroup.reduce((s, x) => s + Math.abs(x.amount), 0);
    matches.push(buildMatch(`M-${pad(mid++)}`, type, 92, found.aGroup, found.bGroup, sumA - sumB,
      [
        `Group sums match within tolerance ($${(sumA).toFixed(2)} vs $${(sumB).toFixed(2)})`,
        `Reference root identical (${ref})`,
        `${found.aGroup.length}:${found.bGroup.length} grouping detected`,
      ],
      [
        { label: "Sum match", weight: 0.55, value: sumA.toFixed(2) },
        { label: "Reference root", weight: 0.3, value: ref },
        { label: "Group", weight: 0.15, value: `${found.aGroup.length}:${found.bGroup.length}` },
      ],
    ));
  }

  // ============ Fuzzy pass on remaining ============
  await phase(4);
  const remainingA = sourceA.rows.filter((x) => !usedA.has(x.id));
  const remainingB = sourceB.rows.filter((x) => !usedB.has(x.id));

  const candidates: ScoredPair[] = [];
  // Cap pairs to keep responsive
  const cap = 5000;
  outer: for (const a of remainingA) {
    for (const b of remainingB) {
      // quick prune: amount within 25% or date within 14d
      if (amountCloseness(a.amount, b.amount) < 0.4 && Math.abs(Date.parse(a.date) - Date.parse(b.date)) > 14 * 86400000) continue;
      candidates.push(scorePair(a, b));
      if (candidates.length >= cap) break outer;
    }
  }
  candidates.sort((x, y) => y.score - x.score);

  await phase(5);
  for (const c of candidates) {
    if (usedA.has(c.a.id) || usedB.has(c.b.id)) continue;
    if (c.score < 0.45) break;
    const type: MatchType = c.score >= 0.6 ? "fuzzy" : "suggested";
    const conf = Math.round(c.score * 100);
    usedA.add(c.a.id); usedB.add(c.b.id);
    const variance = Math.abs(c.a.amount) - Math.abs(c.b.amount);
    matches.push(buildMatch(`M-${pad(mid++)}`, type, conf, [c.a], [c.b], variance,
      [
        `Reference similarity ${(c.refSim * 100).toFixed(0)}% (${c.a.reference} ↔ ${c.b.reference})`,
        `Amount closeness ${(c.amtSim * 100).toFixed(0)}%${variance !== 0 ? ` (Δ ${variance.toFixed(2)})` : ""}`,
        `Date proximity ${(c.dateSim * 100).toFixed(0)}% (Δ ${dayDiff(c.a.date, c.b.date)}d)`,
        c.partySim > 0 ? `Party token overlap ${(c.partySim * 100).toFixed(0)}%` : "Party tokens did not overlap",
      ],
      [
        { label: "Reference", weight: W_REF, value: `${(c.refSim * 100).toFixed(0)}%` },
        { label: "Amount", weight: W_AMT, value: `${(c.amtSim * 100).toFixed(0)}%` },
        { label: "Date", weight: W_DATE, value: `${(c.dateSim * 100).toFixed(0)}%` },
        { label: "Party", weight: W_PARTY, value: `${(c.partySim * 100).toFixed(0)}%` },
      ],
    ));
  }

  const unmatchedA = sourceA.rows.filter((x) => !usedA.has(x.id));
  const unmatchedB = sourceB.rows.filter((x) => !usedB.has(x.id));
  const exact = matches.filter((m) => m.type === "exact").length;
  const fuzzy = matches.filter((m) => m.type === "fuzzy").length;
  const mm = matches.filter((m) => m.type === "many_to_many" || m.type === "one_to_many" || m.type === "many_to_one").length;
  const suggested = matches.filter((m) => m.type === "suggested").length;
  const avgConfidence = matches.length ? Math.round(matches.reduce((s, m) => s + m.confidence, 0) / matches.length) : 0;

  return {
    matches,
    unmatchedA,
    unmatchedB,
    stats: { exact, fuzzy, mm, suggested, unmatched: unmatchedA.length + unmatchedB.length, avgConfidence },
  };
}

function buildMatch(
  id: string,
  type: MatchType,
  confidence: number,
  aSide: ParsedTxn[],
  bSide: ParsedTxn[],
  variance: number,
  reasoning: string[],
  features: { label: string; weight: number; value: string }[],
): MatchRow {
  return {
    id,
    type,
    confidence,
    aSide: aSide.map((x) => toTxn(x, "A")),
    bSide: bSide.map((x) => toTxn(x, "B")),
    variance: +variance.toFixed(2),
    reasoning,
    features,
    status: type === "suggested" || confidence < 85 ? "review" : "auto",
  };
}

function pad(n: number) {
  return n.toString().padStart(3, "0");
}

function dayDiff(a: string, b: string) {
  return Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 86400000);
}

// Subset-sum search: find groups (one side may be size 1) that sum within tolerance
function findGroupMatch(
  aRows: ParsedTxn[],
  bRows: ParsedTxn[],
  tol: number,
): { aGroup: ParsedTxn[]; bGroup: ParsedTxn[] } | null {
  const aSubsets = subsets(aRows);
  const bSubsets = subsets(bRows);
  let best: { aGroup: ParsedTxn[]; bGroup: ParsedTxn[]; diff: number } | null = null;
  for (const ag of aSubsets) {
    if (!ag.length) continue;
    const sa = ag.reduce((s, x) => s + Math.abs(x.amount), 0);
    for (const bg of bSubsets) {
      if (!bg.length) continue;
      if (ag.length === 1 && bg.length === 1) continue; // handled by exact/fuzzy
      const sb = bg.reduce((s, x) => s + Math.abs(x.amount), 0);
      const diff = Math.abs(sa - sb);
      if (diff <= Math.max(tol, Math.abs(sa) * 0.001)) {
        if (!best || (ag.length + bg.length) < (best.aGroup.length + best.bGroup.length)) {
          best = { aGroup: ag, bGroup: bg, diff };
        }
      }
    }
  }
  return best;
}

function subsets<T>(arr: T[]): T[][] {
  const out: T[][] = [[]];
  for (const x of arr) {
    const len = out.length;
    for (let i = 0; i < len; i++) out.push([...out[i], x]);
  }
  return out;
}

export { PHASES };
