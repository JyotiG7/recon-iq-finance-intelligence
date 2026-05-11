import type { CanonicalField, ColumnMapping } from "./types";
import { normalizeAmount, normalizeDate } from "./normalize";

const SYNONYMS: Record<Exclude<CanonicalField, "ignore">, string[]> = {
  reference: ["reference", "ref", "invoice", "invoicenumber", "invoiceno", "invno", "doc", "docnumber", "billno", "txnid", "transactionid", "id"],
  secondary_ref: ["po", "ponumber", "purchaseorder", "secondaryref", "altref", "externalref"],
  date: ["date", "txndate", "transactiondate", "invdate", "invoicedate", "postingdate", "valuedate", "bookingdate"],
  amount: ["amount", "amt", "value", "total", "debit", "credit", "netamount", "grossamount", "usd", "inr", "eur"],
  party: ["party", "customer", "vendor", "payer", "payee", "name", "counterparty", "client", "supplier"],
  description: ["description", "desc", "memo", "narration", "details", "particulars", "notes", "remarks"],
  currency: ["currency", "ccy", "curr"],
};

const FIELDS: (keyof typeof SYNONYMS)[] = ["reference", "secondary_ref", "date", "amount", "party", "description", "currency"];

function normalize(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function scoreHeader(header: string, samples: unknown[]): { target: CanonicalField; confidence: number }[] {
  const norm = normalize(header);
  const out: { target: CanonicalField; confidence: number }[] = [];
  for (const field of FIELDS) {
    const syns = SYNONYMS[field];
    let best = 0;
    for (const syn of syns) {
      if (norm === syn) best = Math.max(best, 1);
      else if (norm.includes(syn) || syn.includes(norm)) best = Math.max(best, 0.8);
      else if (norm.startsWith(syn) || norm.endsWith(syn)) best = Math.max(best, 0.7);
    }
    // Sample-based boost
    const sampleScore = sampleTypeScore(field, samples);
    let conf = best * 0.7 + sampleScore * 0.3;
    if (best === 0 && sampleScore > 0.6) conf = sampleScore * 0.5;
    out.push({ target: field, confidence: Math.round(conf * 100) });
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

function sampleTypeScore(field: CanonicalField, samples: unknown[]): number {
  if (!samples.length) return 0;
  const valid = samples.filter((s) => s != null && s !== "");
  if (!valid.length) return 0;
  let hits = 0;
  for (const s of valid) {
    switch (field) {
      case "date":
        if (normalizeDate(s) != null) hits++;
        break;
      case "amount":
        if (normalizeAmount(s) != null && typeof normalizeAmount(s) === "number") hits++;
        break;
      case "currency": {
        const v = String(s).trim().toUpperCase();
        if (/^[A-Z]{3}$/.test(v)) hits++;
        break;
      }
      case "reference":
      case "secondary_ref":
        if (/[A-Za-z0-9\-_/#]/.test(String(s)) && String(s).length <= 40) hits++;
        break;
      case "party":
      case "description": {
        const v = String(s);
        if (v.length >= 3 && /[A-Za-z]/.test(v)) hits++;
        break;
      }
    }
  }
  return hits / valid.length;
}

export function suggestMapping(headers: string[], rows: Record<string, unknown>[]): ColumnMapping[] {
  const sampleSize = Math.min(rows.length, 25);
  const sample = rows.slice(0, sampleSize);
  const result: ColumnMapping[] = [];
  const usedTargets = new Set<CanonicalField>();
  // Score each header
  const scored = headers.map((h) => {
    const samples = sample.map((r) => r[h]);
    return { header: h, scores: scoreHeader(h, samples) };
  });
  // Greedy assignment: pick best (header, target) pairs by descending confidence
  const flat: { header: string; target: CanonicalField; confidence: number }[] = [];
  scored.forEach(({ header, scores }) =>
    scores.forEach((s) => flat.push({ header, target: s.target, confidence: s.confidence })),
  );
  flat.sort((a, b) => b.confidence - a.confidence);
  const headerMapped = new Map<string, ColumnMapping>();
  for (const item of flat) {
    if (headerMapped.has(item.header)) continue;
    if (usedTargets.has(item.target)) continue;
    if (item.confidence < 35) continue;
    const alts = scored.find((s) => s.header === item.header)!.scores
      .filter((a) => a.target !== item.target)
      .slice(0, 3);
    headerMapped.set(item.header, {
      source: item.header,
      target: item.target,
      confidence: item.confidence,
      alternatives: alts,
    });
    usedTargets.add(item.target);
  }
  for (const h of headers) {
    if (headerMapped.has(h)) {
      result.push(headerMapped.get(h)!);
    } else {
      const alts = scored.find((s) => s.header === h)!.scores.slice(0, 3);
      result.push({ source: h, target: "ignore", confidence: 0, alternatives: alts });
    }
  }
  return result;
}

export const CANONICAL_FIELDS: CanonicalField[] = [
  "reference",
  "secondary_ref",
  "date",
  "amount",
  "party",
  "description",
  "currency",
  "ignore",
];

export const FIELD_LABELS: Record<CanonicalField, string> = {
  reference: "Reference",
  secondary_ref: "Secondary ref",
  date: "Date",
  amount: "Amount",
  party: "Party",
  description: "Description",
  currency: "Currency",
  ignore: "Ignore",
};
