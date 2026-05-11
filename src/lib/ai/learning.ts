import type { AuditEvent } from "@/lib/types";

export interface LearningSignal {
  id: string;
  at: string;
  category: "matching" | "categorization" | "root_cause" | "anomaly" | "normalization";
  action: "accepted" | "rejected" | "overridden" | "auto_promoted";
  description: string;
  confidenceShift: number; // -10..+10 percentage points
  actor: string;
  target: string;
}

const CATEGORIES: LearningSignal["category"][] = ["matching", "categorization", "root_cause", "anomaly", "normalization"];

const TEMPLATES: Record<LearningSignal["category"], string[]> = {
  matching: [
    "User accepted fuzzy match — model weights for token-set similarity reinforced",
    "User rejected suggested match — date-tolerance window narrowed",
    "Auto-promoted PAY-99* normalization rule from learned pattern",
  ],
  categorization: [
    "User reclassified exception as duplicate — duplicate-detector recall improved",
    "User confirmed timing-difference label — model precision +0.3pp",
  ],
  root_cause: [
    "Analyst accepted FX revaluation diagnosis — confidence calibration tightened",
    "Controller overrode root-cause to 'reference mismatch' — vendor-master priors updated",
  ],
  anomaly: [
    "Anomaly flagged as benign by user — false-positive rate −0.2pp",
    "Anomaly confirmed material — sensitivity for similar patterns increased",
  ],
  normalization: [
    "Vendor-name normalization rule learned: 'Wayne Ent.' ↔ 'Wayne Enterprises'",
    "Reference prefix 'GLB/' added to strip-list",
  ],
};

/**
 * Synthesize learning signals from audit events + a deterministic seed,
 * to back the AI Learning Visibility Timeline.
 */
export function buildLearningSignals(audit: AuditEvent[]): LearningSignal[] {
  const out: LearningSignal[] = [];
  audit.forEach((a, i) => {
    if (!["match", "exception", "config", "approval"].includes(a.category)) return;
    const cat = CATEGORIES[i % CATEGORIES.length];
    const tmpls = TEMPLATES[cat];
    out.push({
      id: `LS-${a.id}`,
      at: a.at,
      category: cat,
      action: a.actor.role === "ai" ? "auto_promoted" : i % 3 === 0 ? "rejected" : "accepted",
      description: tmpls[i % tmpls.length],
      confidenceShift: ((i % 7) - 3) * 0.4 + 1.2,
      actor: a.actor.name,
      target: a.target,
    });
  });
  // Pad with deterministic synthetic signals over the past 14 days
  const base = Date.now();
  for (let d = 0; d < 14; d++) {
    const perDay = 2 + (d % 4);
    for (let k = 0; k < perDay; k++) {
      const cat = CATEGORIES[(d + k) % CATEGORIES.length];
      const tmpls = TEMPLATES[cat];
      out.push({
        id: `LS-S-${d}-${k}`,
        at: new Date(base - d * 86400_000 - k * 3600_000).toISOString(),
        category: cat,
        action: k % 4 === 0 ? "auto_promoted" : k % 3 === 0 ? "rejected" : "accepted",
        description: tmpls[(d + k) % tmpls.length],
        confidenceShift: (((d + k) % 9) - 4) * 0.35 + 0.8,
        actor: ["AI Copilot", "S. Reynolds", "J. Park", "A. Kulkarni", "L. Janssen"][(d + k) % 5],
        target: `EXC-${1040 + ((d + k) % 6)}`,
      });
    }
  }
  return out.sort((a, b) => +new Date(b.at) - +new Date(a.at));
}

export function buildAccuracyTrend(signals: LearningSignal[]): { day: string; accuracy: number; signals: number }[] {
  const map = new Map<string, { day: string; accuracy: number; signals: number }>();
  const today = new Date();
  for (let d = 13; d >= 0; d--) {
    const dt = new Date(today.getTime() - d * 86400_000);
    const key = dt.toISOString().slice(0, 10);
    const day = dt.toLocaleDateString("en", { month: "short", day: "numeric" });
    map.set(key, { day, accuracy: 89.5 + (13 - d) * 0.18 + Math.sin(d) * 0.4, signals: 0 });
  }
  for (const s of signals) {
    const key = s.at.slice(0, 10);
    if (map.has(key)) map.get(key)!.signals += 1;
  }
  return Array.from(map.values());
}
