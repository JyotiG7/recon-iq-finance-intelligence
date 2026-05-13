export type TrustTier = "auto" | "review" | "manual";

export interface TrustMeta {
  tier: TrustTier;
  label: string;
  action: string;
  tone: "success" | "warning" | "danger";
  /** Tailwind text + bg + border classes using semantic tokens */
  cls: string;
  /** Border-left strip class for table rows */
  stripCls: string;
}

export function trustFromConfidence(c: number): TrustMeta {
  if (c >= 85)
    return {
      tier: "auto",
      label: "Auto-match",
      action: "Safe to auto-post",
      tone: "success",
      cls: "border-success/30 bg-success/10 text-success",
      stripCls: "border-l-4 border-l-success/70",
    };
  if (c >= 60)
    return {
      tier: "review",
      label: "Needs review",
      action: "Human verification recommended",
      tone: "warning",
      cls: "border-warning/30 bg-warning/10 text-warning",
      stripCls: "border-l-4 border-l-warning/70",
    };
  return {
    tier: "manual",
    label: "Manual",
    action: "Resolve as exception",
    tone: "danger",
    cls: "border-danger/30 bg-danger/10 text-danger",
    stripCls: "border-l-4 border-l-danger/70",
  };
}
