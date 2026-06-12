import type { MatchRow } from "../types";

export type CanonicalField =
  | "reference"
  | "date"
  | "amount"
  | "party"
  | "description"
  | "secondary_ref"
  | "currency"
  | "ignore";

export interface ColumnMapping {
  source: string;
  target: CanonicalField;
  confidence: number;
  alternatives: { target: CanonicalField; confidence: number }[];
}

export interface ParsedTxn {
  id: string;
  rowIndex: number;
  reference: string;
  normalizedRef: string;
  date: string; // ISO yyyy-mm-dd
  amount: number;
  party: string;
  description: string;
  secondaryRef?: string;
  currency?: string;
  // When this row was carried forward from a prior period's unmatched set,
  // this marker lets the UI display a "Carried from {period}" chip and the
  // matcher treat it normally.
  carriedFrom?: { reconId: string; period: string };
}

export interface RowIssue {
  rowIndex: number;
  field?: CanonicalField;
  level: "error" | "warning";
  message: string;
}

export interface Dataset {
  name: string;
  side: "A" | "B";
  sourceFile: string;
  sheetName?: string;
  headers: string[];
  rawRowCount: number;
  rows: ParsedTxn[];
  mapping: ColumnMapping[];
  issues: RowIssue[];
  stats: {
    totalRows: number;
    validRows: number;
    errors: number;
    warnings: number;
    sumAmount: number;
    minDate?: string;
    maxDate?: string;
    currencies: string[];
  };
}

export interface MatchRunResult {
  matches: MatchRow[];
  unmatchedA: ParsedTxn[];
  unmatchedB: ParsedTxn[];
  stats: {
    exact: number;
    fuzzy: number;
    mm: number;
    suggested: number;
    unmatched: number;
    avgConfidence: number;
  };
}
