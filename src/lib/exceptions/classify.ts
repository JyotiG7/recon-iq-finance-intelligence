import type { ExceptionItem } from "@/lib/types";
import type { LucideIcon } from "lucide-react";
import { Clock, FileX2, ShieldCheck, Search } from "lucide-react";

export type ExceptionCategory = "timing" | "permanent" | "policy_accepted" | "investigation";

export interface CategoryMeta {
  label: string;
  short: string;
  description: string;
  isImpact: boolean;
  tone: "info" | "danger" | "success" | "warning";
  cls: string; // tailwind classes for badges
  icon: LucideIcon;
}

export const CATEGORY_META: Record<ExceptionCategory, CategoryMeta> = {
  timing: {
    label: "Timing difference",
    short: "Timing",
    description: "Will auto-clear in the next period close.",
    isImpact: false,
    tone: "info",
    cls: "border-info/30 bg-info/10 text-info",
    icon: Clock,
  },
  permanent: {
    label: "Permanent difference",
    short: "Permanent",
    description: "Real difference — must be booked / written off.",
    isImpact: true,
    tone: "danger",
    cls: "border-danger/30 bg-danger/10 text-danger",
    icon: FileX2,
  },
  policy_accepted: {
    label: "Policy-accepted variance",
    short: "Policy",
    description: "Within tolerance or matched a suppression rule.",
    isImpact: false,
    tone: "success",
    cls: "border-success/30 bg-success/10 text-success",
    icon: ShieldCheck,
  },
  investigation: {
    label: "Investigation required",
    short: "Investigate",
    description: "Needs human review.",
    isImpact: true,
    tone: "warning",
    cls: "border-warning/30 bg-warning/10 text-warning",
    icon: Search,
  },
};

export const CATEGORY_ORDER: ExceptionCategory[] = [
  "investigation",
  "permanent",
  "timing",
  "policy_accepted",
];

export type RuleField = "title" | "rootCause" | "impact" | "category";
export type RuleOp = "contains" | "equals" | "lt" | "gt" | "lte" | "gte";
export type RuleAction = "suppress" | "policy_accepted";

export interface SuppressionRule {
  id: string;
  name: string;
  enabled: boolean;
  field: RuleField;
  op: RuleOp;
  value: string | number;
  action: RuleAction;
}

export interface Classification {
  category: ExceptionCategory;
  isImpact: boolean;
  isSuppressed: boolean;
  matchedRule?: SuppressionRule;
  reason: string;
}

export type EnrichedException = ExceptionItem & { classification: Classification };

function ruleMatches(rule: SuppressionRule, e: ExceptionItem, currentCategory: ExceptionCategory): boolean {
  let lhs: string | number;
  switch (rule.field) {
    case "title": lhs = e.title.toLowerCase(); break;
    case "rootCause": lhs = e.rootCause; break;
    case "impact": lhs = Math.abs(e.impact); break;
    case "category": lhs = currentCategory; break;
  }
  const rhs = typeof rule.value === "string" ? rule.value.toLowerCase() : rule.value;
  switch (rule.op) {
    case "contains": return typeof lhs === "string" && typeof rhs === "string" && lhs.includes(rhs);
    case "equals":   return String(lhs) === String(rhs);
    case "lt":  return Number(lhs) <  Number(rhs);
    case "lte": return Number(lhs) <= Number(rhs);
    case "gt":  return Number(lhs) >  Number(rhs);
    case "gte": return Number(lhs) >= Number(rhs);
  }
}

export function classify(
  e: ExceptionItem,
  rules: SuppressionRule[],
  policyTolerance: number,
  override?: ExceptionCategory,
): Classification {
  if (override) {
    const meta = CATEGORY_META[override];
    return { category: override, isImpact: meta.isImpact, isSuppressed: !meta.isImpact, reason: "Manual override" };
  }

  // Base auto-classification
  let category: ExceptionCategory;
  let reason: string;
  if (e.rootCause === "timing") {
    category = "timing"; reason = "Root cause = timing";
  } else if (e.rootCause === "fx_revaluation") {
    category = "permanent"; reason = "Root cause = FX revaluation";
  } else if (
    Math.abs(e.impact) <= policyTolerance &&
    (e.rootCause === "amount_variance" || e.rootCause === "reference_mismatch")
  ) {
    category = "policy_accepted"; reason = `Within tolerance (≤ $${policyTolerance})`;
  } else {
    category = "investigation"; reason = "Needs human review";
  }

  // Apply user rules
  const enabled = rules.filter((r) => r.enabled);
  for (const r of enabled) {
    if (ruleMatches(r, e, category)) {
      const newCategory: ExceptionCategory = r.action === "suppress" ? "policy_accepted" : "policy_accepted";
      return {
        category: newCategory,
        isImpact: false,
        isSuppressed: true,
        matchedRule: r,
        reason: `Suppressed by rule "${r.name}"`,
      };
    }
  }

  return { category, isImpact: CATEGORY_META[category].isImpact, isSuppressed: false, reason };
}

export function applyClassification(
  items: ExceptionItem[],
  rules: SuppressionRule[],
  policyTolerance: number,
  overrides: Record<string, ExceptionCategory>,
): EnrichedException[] {
  return items.map((e) => ({
    ...e,
    classification: classify(e, rules, policyTolerance, overrides[e.id]),
  }));
}
