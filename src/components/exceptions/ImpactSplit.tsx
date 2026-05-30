import { AlertCircle, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtCurrency } from "@/lib/format";
import type { EnrichedException } from "@/lib/exceptions/classify";

export function ImpactSplit({
  items,
  view,
  onChangeView,
  currency,
}: {
  items: EnrichedException[];
  view: "impact" | "non_impact" | "both";
  onChangeView: (v: "impact" | "non_impact" | "both") => void;
  currency: string;
}) {
  const impact = items.filter((e) => e.classification.isImpact);
  const non = items.filter((e) => !e.classification.isImpact);
  const sum = (xs: EnrichedException[]) => xs.reduce((s, e) => s + Math.abs(e.impact), 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
      <SplitCard
        active={view !== "non_impact"}
        onClick={() => onChangeView("impact")}
        tone="danger"
        icon={AlertCircle}
        label="Impact on reconciliation"
        sub={`${impact.length} items · need action`}
        amount={fmtCurrency(sum(impact), currency, true)}
      />
      <SplitCard
        active={view !== "impact"}
        onClick={() => onChangeView("non_impact")}
        tone="muted"
        icon={EyeOff}
        label="Non-impact items"
        sub={`${non.length} items · suppressed / accepted`}
        amount={fmtCurrency(sum(non), currency, true)}
      />
    </div>
  );
}

function SplitCard({
  active,
  tone,
  icon: Icon,
  label,
  sub,
  amount,
  onClick,
}: {
  active: boolean;
  tone: "danger" | "muted";
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  sub: string;
  amount: string;
  onClick: () => void;
}) {
  const accent =
    tone === "danger"
      ? active
        ? "border-danger/40 bg-danger/5"
        : "border-border bg-surface-1"
      : active
      ? "border-border bg-surface-2"
      : "border-border bg-surface-1 opacity-80";
  const textTone = tone === "danger" ? "text-danger" : "text-muted-foreground";
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-xl border p-4 text-left transition-colors hover:bg-surface-2/60 flex items-center gap-3",
        accent,
      )}
    >
      <div className={cn("size-9 rounded-lg grid place-items-center", tone === "danger" ? "bg-danger/10 text-danger" : "bg-surface-3 text-muted-foreground")}>
        <Icon className="size-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">{label}</div>
        <div className="text-[12px] text-muted-foreground">{sub}</div>
      </div>
      <div className={cn("font-display text-xl font-bold tabular", textTone)}>{amount}</div>
    </button>
  );
}
