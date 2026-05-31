import type { ExceptionItem, EntityCode } from "../types";



export type HeatDimension = "entity" | "category" | "rootCause";

export interface HeatCell {
  rowKey: string;
  rowLabel: string;
  colKey: string;
  colLabel: string;
  count: number;
  impact: number;
  severityScore: number;
  ageScore: number;
  recurrenceScore: number;
  riskScore: number; // 0-100
  level: "zero" | "low" | "mid" | "high" | "critical";
  topCauses: string[];
}

export interface HeatRow {
  key: string;
  label: string;
  cells: HeatCell[];
  totalRisk: number;
  forecast: number; // next-period predicted risk 0-100
  trend: "up" | "down" | "flat";
}

export interface HeatGrid {
  cols: { key: string; label: string }[];
  rows: HeatRow[];
  dimension: HeatDimension;
}

const SEV_WEIGHT: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };

function periodCols(periods: number): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = periods - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 7 * 86400000);
    out.push({ key: `W-${i}`, label: `W${periods - i}` });
  }
  return out;
}

export function buildHeatGrid(items: ExceptionItem[], dimension: HeatDimension = "entity", periods = 8): HeatGrid {
  const cols = periodCols(periods);

  let rowDefs: { key: string; label: string }[] = [];
  if (dimension === "entity") {
    // Derive entity rows from the actual exception items so real orgs never
    // see seeded Acme entities leak into their heatmap. Empty items → empty
    // grid, which the page renders as a clean zero-state.
    rowDefs = Array.from(new Set(items.map((e) => e.entity).filter(Boolean)))
      .map((code) => ({ key: code as string, label: code as string }));
  } else if (dimension === "rootCause") {
    rowDefs = Array.from(new Set(items.map((e) => e.rootCause))).map((c) => ({ key: c, label: c.replace(/_/g, " ") }));
  } else {
    rowDefs = Array.from(new Set(items.map((e) => e.priority))).map((c) => ({ key: c, label: c }));
  }


  const rows: HeatRow[] = rowDefs.map((r, ri) => {
    const cells: HeatCell[] = cols.map((c, ci) => {
      // Synthesize: distribute exceptions deterministically across periods
      const matchRow = items.filter((e) => {
        if (dimension === "entity") return e.entity === r.key;
        if (dimension === "rootCause") return e.rootCause === r.key;
        return e.priority === r.key;
      });
      // Deterministic time bucket using id hash
      const bucket = matchRow.filter((_, idx) => ((idx + ri + ci) * 7) % periods === ci % periods || (idx % periods === ci));
      const slice = bucket.slice(0, Math.max(1, Math.ceil(matchRow.length / periods) + ((ri + ci) % 2)));

      const count = slice.length;
      const impact = slice.reduce((s, e) => s + (e.impact || 0), 0);
      const severityScore = slice.reduce((s, e) => s + (SEV_WEIGHT[e.priority] || 1), 0);
      const ageScore = slice.reduce((s, e) => s + Math.min(30, e.ageDays), 0);
      const recurrenceScore = matchRow.length > 3 ? Math.min(20, matchRow.length) : 0;

      // Composite 0-100
      const raw = count * 4 + severityScore * 5 + ageScore * 0.6 + recurrenceScore * 1.5 + Math.log1p(impact) * 1.2;
      const riskScore = Math.min(100, Math.round(raw));
      const level = scoreLevel(riskScore);
      const topCauses = Array.from(new Set(slice.map((e) => e.rootCause))).slice(0, 3);

      return { rowKey: r.key, rowLabel: r.label, colKey: c.key, colLabel: c.label, count, impact, severityScore, ageScore, recurrenceScore, riskScore, level, topCauses };
    });

    const totalRisk = Math.round(cells.reduce((s, c) => s + c.riskScore, 0) / cells.length);
    const forecast = forecastNext(cells.map((c) => c.riskScore));
    const trend = forecast > totalRisk + 3 ? "up" : forecast < totalRisk - 3 ? "down" : "flat";

    return { key: r.key, label: r.label, cells, totalRisk, forecast, trend };
  });

  return { cols, rows, dimension };
}

function scoreLevel(s: number): HeatCell["level"] {
  if (s === 0) return "zero";
  if (s < 25) return "low";
  if (s < 50) return "mid";
  if (s < 75) return "high";
  return "critical";
}

// Weighted moving average + recurrence boost
function forecastNext(series: number[]): number {
  if (!series.length) return 0;
  const weights = series.map((_, i) => i + 1);
  const sumW = weights.reduce((a, b) => a + b, 0);
  const wma = series.reduce((s, v, i) => s + v * weights[i], 0) / sumW;
  // boost if last 3 trending up
  const tail = series.slice(-3);
  const trendBoost = tail.length === 3 && tail[2] > tail[0] ? (tail[2] - tail[0]) * 0.3 : 0;
  return Math.max(0, Math.min(100, Math.round(wma + trendBoost)));
}

export function levelToToken(level: HeatCell["level"]) {
  return `hsl(var(--heat-${level === "zero" ? "zero" : level}))`;
}
