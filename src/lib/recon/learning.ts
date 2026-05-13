import type { MatchRow, Transaction } from "../types";

export type DecisionKind = "accept" | "reject" | "auto";

export interface VendorPattern {
  /** Normalized vendor key (lowercased trimmed) */
  vendor: string;
  /** Display label of vendor as last seen */
  label: string;
  /** Distinct reference formats observed (e.g. "INV-####", "####", "RCPT/####") */
  formats: string[];
  /** Transformations learned, e.g. 'Removed "INV-" prefix' */
  transformations: string[];
  /** Sample reference normalizations (raw → normalized) */
  samples: { raw: string; normalized: string }[];
  /** Total accepted matches involving this vendor */
  accepted: number;
  /** Total rejected matches involving this vendor */
  rejected: number;
  /** Last activity ISO */
  lastSeen: string;
}

export interface DecisionLogEntry {
  id: string;
  matchId: string;
  vendor: string;
  signature: string;
  kind: DecisionKind;
  confidence: number;
  at: string;
}

export interface SuggestedRule {
  id: string;
  vendor: string;
  pattern: string;
  transformation: string;
  occurrences: number;
  /** 0..1 — accepted / total */
  precision: number;
  reason: string;
}

/* --------------------------- pure helpers --------------------------- */

export function vendorKey(t?: Transaction): string {
  return (t?.party || "").trim().toLowerCase();
}

export function vendorOf(m: MatchRow): { key: string; label: string } {
  const t = m.aSide[0] || m.bSide[0];
  const label = t?.party || "Unknown";
  return { key: vendorKey(t), label };
}

/** Generalize a reference into a format mask: digits → #, letters → A. */
export function refFormat(ref: string): string {
  if (!ref) return "";
  return ref
    .replace(/\d+/g, (m) => "#".repeat(Math.min(m.length, 6)))
    .replace(/[A-Za-z]+/g, (m) => "A".repeat(Math.min(m.length, 4)));
}

/** Derive transformation labels from raw vs normalized reference. */
export function deriveTransformations(raw: string, normalized: string): string[] {
  if (!raw || !normalized || raw === normalized) return [];
  const out: string[] = [];
  const upper = raw.toUpperCase();
  if (upper.startsWith("INV-") || upper.startsWith("INV")) out.push('Removed "INV" prefix');
  if (raw.includes("/")) out.push(`Stripped path prefix "${raw.split("/")[0]}/"`);
  if (/[^a-z0-9]/i.test(raw) && /^[0-9]+$/.test(normalized)) out.push("Stripped non-alphanumeric chars");
  if (raw.length !== normalized.length && !out.length) out.push(`Trimmed ${raw.length - normalized.length} chars`);
  if (!out.length) out.push(`Normalized "${raw}" → "${normalized}"`);
  return out;
}

/** Stable-ish signature for a match used to detect repeats. */
export function signatureFor(m: MatchRow): string {
  const a = m.aSide[0];
  const b = m.bSide[0];
  return [
    vendorKey(a) || vendorKey(b),
    refFormat(a?.reference || ""),
    refFormat(b?.reference || ""),
    m.type,
  ].join("|");
}

/* --------------------------- insight derivation --------------------------- */

export interface LearningInsight {
  /** Has the vendor been seen before with at least one accepted match. */
  vendorKnown: boolean;
  /** Same signature seen N times before */
  repeatCount: number;
  /** A learned transformation matches this match's normalization */
  transformLearned: boolean;
  /** Aggregate accepted count for vendor */
  accepted: number;
  /** Suggested confidence boost label */
  message: string | null;
}

export function buildInsight(
  m: MatchRow,
  patterns: Record<string, VendorPattern>,
  log: DecisionLogEntry[],
): LearningInsight {
  const { key } = vendorOf(m);
  const p = patterns[key];
  const sig = signatureFor(m);
  const repeatCount = log.filter((e) => e.signature === sig && e.matchId !== m.id).length;
  const a = m.aSide[0];
  const transforms = a ? deriveTransformations(a.reference, a.normalizedRef) : [];
  const transformLearned = !!p && transforms.some((t) => p.transformations.includes(t));
  const vendorKnown = !!p && p.accepted > 0;

  let message: string | null = null;
  if (transformLearned && p) {
    message = `Learned "${transforms[0]}" from ${p.accepted} prior accept${p.accepted === 1 ? "" : "s"} for ${p.label}`;
  } else if (repeatCount > 0) {
    message = `Same pattern seen ${repeatCount}× before — model has learned this match shape`;
  } else if (vendorKnown && p) {
    message = `Vendor known · ${p.accepted} accepted, ${p.rejected} rejected historically`;
  }

  return {
    vendorKnown,
    repeatCount,
    transformLearned,
    accepted: p?.accepted ?? 0,
    message,
  };
}

/* --------------------------- mutation helpers --------------------------- */

export function applyDecision(
  state: { patterns: Record<string, VendorPattern>; log: DecisionLogEntry[] },
  m: MatchRow,
  kind: DecisionKind,
): { patterns: Record<string, VendorPattern>; log: DecisionLogEntry[] } {
  const { key, label } = vendorOf(m);
  if (!key) return state;
  const now = new Date().toISOString();
  const prev: VendorPattern = state.patterns[key] ?? {
    vendor: key,
    label,
    formats: [],
    transformations: [],
    samples: [],
    accepted: 0,
    rejected: 0,
    lastSeen: now,
  };

  const refs = [...m.aSide, ...m.bSide];
  const formats = new Set(prev.formats);
  const transformations = new Set(prev.transformations);
  const samples = [...prev.samples];
  for (const t of refs) {
    const f = refFormat(t.reference);
    if (f) formats.add(f);
    deriveTransformations(t.reference, t.normalizedRef).forEach((x) => transformations.add(x));
    if (
      t.normalizedRef &&
      t.normalizedRef !== t.reference &&
      !samples.find((s) => s.raw === t.reference) &&
      samples.length < 8
    ) {
      samples.push({ raw: t.reference, normalized: t.normalizedRef });
    }
  }

  const next: VendorPattern = {
    ...prev,
    label,
    formats: Array.from(formats).slice(0, 8),
    transformations: Array.from(transformations).slice(0, 8),
    samples,
    accepted: prev.accepted + (kind === "accept" ? 1 : 0),
    rejected: prev.rejected + (kind === "reject" ? 1 : 0),
    lastSeen: now,
  };

  const entry: DecisionLogEntry = {
    id: `${m.id}-${now}`,
    matchId: m.id,
    vendor: key,
    signature: signatureFor(m),
    kind,
    confidence: m.confidence,
    at: now,
  };

  return {
    patterns: { ...state.patterns, [key]: next },
    log: [entry, ...state.log].slice(0, 500),
  };
}

/** Derive auto-suggested rules from the vendor pattern table + decision log. */
export function deriveSuggestedRules(
  patterns: Record<string, VendorPattern>,
  log: DecisionLogEntry[],
): SuggestedRule[] {
  const out: SuggestedRule[] = [];
  for (const p of Object.values(patterns)) {
    const total = p.accepted + p.rejected;
    if (total < 3) continue;
    const precision = p.accepted / total;
    if (precision < 0.8) continue;
    const transformation = p.transformations[0] ?? "Use vendor reference as-is";
    const pattern = p.formats[0] ?? "*";
    out.push({
      id: `sg-${p.vendor}`,
      vendor: p.label,
      pattern,
      transformation,
      occurrences: total,
      precision,
      reason: `${p.accepted} of ${total} matches accepted for ${p.label}`,
    });
  }
  // Add signature-frequency rules
  const sigCounts = new Map<string, { count: number; vendor: string; sig: string }>();
  for (const e of log) {
    if (e.kind !== "accept") continue;
    const k = e.signature;
    const v = sigCounts.get(k);
    if (v) v.count += 1;
    else sigCounts.set(k, { count: 1, vendor: e.vendor, sig: k });
  }
  for (const { count, vendor, sig } of sigCounts.values()) {
    if (count < 3) continue;
    const id = `sg-sig-${sig}`;
    if (out.find((r) => r.id === id)) continue;
    out.push({
      id,
      vendor,
      pattern: sig.split("|")[1] || "*",
      transformation: "Auto-accept on identical signature",
      occurrences: count,
      precision: 1,
      reason: `Signature seen and accepted ${count}× in a row`,
    });
  }
  return out.sort((a, b) => b.occurrences - a.occurrences);
}
