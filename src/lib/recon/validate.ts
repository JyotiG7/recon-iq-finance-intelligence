import type { ColumnMapping, Dataset, ParsedTxn, RowIssue } from "./types";
import { normalizeAmount, normalizeDate, normalizeReference } from "./normalize";

export interface ValidateInput {
  fileName: string;
  sheetName?: string;
  side: "A" | "B";
  headers: string[];
  rows: Record<string, unknown>[];
  mapping: ColumnMapping[];
}

export function validateAndBuildDataset(input: ValidateInput): Dataset {
  const { rows, mapping } = input;
  const colFor = (target: string) => mapping.find((m) => m.target === target)?.source;
  const refCol = colFor("reference");
  const dateCol = colFor("date");
  const amountCol = colFor("amount");
  const partyCol = colFor("party");
  const descCol = colFor("description");
  const secCol = colFor("secondary_ref");
  const ccyCol = colFor("currency");

  const issues: RowIssue[] = [];
  const parsed: ParsedTxn[] = [];
  const seenRef = new Map<string, number>();
  const currencies = new Set<string>();
  let sum = 0;
  let minDate: string | undefined;
  let maxDate: string | undefined;

  if (!refCol) issues.push({ rowIndex: -1, field: "reference", level: "error", message: "No column mapped to Reference" });
  if (!amountCol) issues.push({ rowIndex: -1, field: "amount", level: "error", message: "No column mapped to Amount" });
  if (!dateCol) issues.push({ rowIndex: -1, field: "date", level: "error", message: "No column mapped to Date" });

  rows.forEach((row, i) => {
    const rowIndex = i + 2; // header is row 1
    const refRaw = refCol ? row[refCol] : undefined;
    const amtRaw = amountCol ? row[amountCol] : undefined;
    const dateRaw = dateCol ? row[dateCol] : undefined;

    const reference = refRaw != null ? String(refRaw).trim() : "";
    const amount = normalizeAmount(amtRaw);
    const date = normalizeDate(dateRaw);

    let rowOk = true;
    if (!reference) {
      issues.push({ rowIndex, field: "reference", level: "error", message: "Missing reference" });
      rowOk = false;
    }
    if (amount == null) {
      issues.push({ rowIndex, field: "amount", level: "error", message: `Invalid amount: ${String(amtRaw ?? "")}` });
      rowOk = false;
    }
    if (!date) {
      issues.push({ rowIndex, field: "date", level: "error", message: `Invalid date: ${String(dateRaw ?? "")}` });
      rowOk = false;
    }
    if (!rowOk || amount == null || !date) return;

    const normalizedRef = normalizeReference(reference);
    const prior = seenRef.get(normalizedRef);
    if (prior != null) {
      issues.push({ rowIndex, field: "reference", level: "warning", message: `Duplicate reference (also row ${prior})` });
    } else {
      seenRef.set(normalizedRef, rowIndex);
    }

    const ccy = ccyCol ? String(row[ccyCol] ?? "").trim().toUpperCase() : "";
    if (ccy) currencies.add(ccy);

    sum += amount;
    if (!minDate || date < minDate) minDate = date;
    if (!maxDate || date > maxDate) maxDate = date;

    parsed.push({
      id: `${input.side}${rowIndex}`,
      rowIndex,
      reference,
      normalizedRef,
      date,
      amount,
      party: partyCol ? String(row[partyCol] ?? "").trim() : "",
      description: descCol ? String(row[descCol] ?? "").trim() : "",
      secondaryRef: secCol ? String(row[secCol] ?? "").trim() : undefined,
      currency: ccy || undefined,
    });
  });

  if (currencies.size > 1) {
    issues.push({ rowIndex: -1, field: "currency", level: "warning", message: `Mixed currencies detected: ${[...currencies].join(", ")}` });
  }

  return {
    name: `${input.fileName}${input.sheetName ? ` · ${input.sheetName}` : ""}`,
    side: input.side,
    sourceFile: input.fileName,
    sheetName: input.sheetName,
    headers: input.headers,
    rawRowCount: rows.length,
    rows: parsed,
    mapping,
    issues,
    stats: {
      totalRows: rows.length,
      validRows: parsed.length,
      errors: issues.filter((x) => x.level === "error").length,
      warnings: issues.filter((x) => x.level === "warning").length,
      sumAmount: sum,
      minDate,
      maxDate,
      currencies: [...currencies],
    },
  };
}
