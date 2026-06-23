import { Hash, DollarSign, CalendarDays, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { MatchRow } from "@/lib/types";
import { refSimilarity, amountCloseness, dateProximity, tokenJaccard } from "@/lib/recon/similarity";
import { absSum, matchAbsDelta, matchDeltaPct, isAmountExact } from "@/lib/recon/matchAmount";

type FactorTone = "success" | "warning" | "danger" | "muted";

export interface MatchFactor {
  key: "reference" | "amount" | "date" | "party";
  label: string;
  short: string;
  detail: string;
  tone: FactorTone;
  score: number; // 0..1
}

const TONE_CLS: Record<FactorTone, string> = {
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-danger/30 bg-danger/10 text-danger",
  muted: "border-border bg-surface-2 text-muted-foreground",
};

const ICONS = {
  reference: Hash,
  amount: DollarSign,
  date: CalendarDays,
  party: Users,
} as const;

function toneFor(score: number): FactorTone {
  if (score >= 0.85) return "success";
  if (score >= 0.6) return "warning";
  if (score > 0) return "danger";
  return "muted";
}

export function deriveFactors(m: MatchRow): MatchFactor[] {
  const a = m.aSide[0];
  const b = m.bSide[0];
  if (!a || !b) return [];

  // Sign-agnostic: opposite-signed equal Net Amounts (e.g. -2123 vs +2123)
  // represent the same value across sources and must show as Exact. All
  // amount math is centralized in lib/recon/matchAmount.
  const aSum = absSum(m.aSide);
  const bSum = absSum(m.bSide);
  const amtScore = amountCloseness(aSum, bSum);
  const exact = isAmountExact(m);
  const amtDelta = matchAbsDelta(m);
  const amtPct = matchDeltaPct(m);

  const refScore = refSimilarity(a.normalizedRef || a.reference, b.normalizedRef || b.reference);
  const aRef = a.reference + (a.normalizedRef && a.normalizedRef !== a.reference ? `→${a.normalizedRef}` : "");
  const bRef = b.reference + (b.normalizedRef && b.normalizedRef !== b.reference ? `→${b.normalizedRef}` : "");

  const dateScore = dateProximity(a.date, b.date, 7);
  const days = Math.abs((Date.parse(a.date) - Date.parse(b.date)) / 86400000);

  const partyScore = tokenJaccard(a.party, b.party);

  return [
    {
      key: "reference",
      label: "Reference",
      short: refScore >= 0.99 ? "Exact" : `${Math.round(refScore * 100)}%`,
      detail: `${aRef} ↔ ${bRef} · ${Math.round(refScore * 100)}% similar`,
      tone: toneFor(refScore),
      score: refScore,
    },
    {
      key: "amount",
      label: "Amount",
      short: exact ? "Exact" : `Δ ${amtPct < 1 ? amtPct.toFixed(2) : amtPct.toFixed(1)}%`,
      detail: exact
        ? `Exact match (sum $${aSum.toLocaleString()})`
        : `Δ $${amtDelta.toLocaleString()} (${amtPct.toFixed(2)}%) — tolerance applied`,
      tone: exact ? "success" : toneFor(amtScore),
      score: exact ? 1 : amtScore,
    },
    {
      key: "date",
      label: "Date",
      short: days === 0 ? "Same day" : `${Math.round(days)}d`,
      detail:
        days === 0
          ? "Same posting date"
          : `${Math.round(days)} day window between ${a.date} and ${b.date}`,
      tone: toneFor(dateScore),
      score: dateScore,
    },
    {
      key: "party",
      label: "Party",
      short: partyScore >= 0.99 ? "Match" : partyScore > 0 ? `${Math.round(partyScore * 100)}%` : "—",
      detail: `${a.party || "—"} ↔ ${b.party || "—"}`,
      tone: toneFor(partyScore),
      score: partyScore,
    },
  ];
}

export function MatchFactors({
  match,
  size = "sm",
  className,
}: {
  match: MatchRow;
  size?: "xs" | "sm";
  className?: string;
}) {
  const factors = deriveFactors(match);
  const padCls = size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]";
  const iconSize = size === "xs" ? "size-2.5" : "size-3";
  return (
    <div className={cn("flex flex-wrap gap-1", className)}>
      {factors.map((f) => {
        const Icon = ICONS[f.key];
        return (
          <Tooltip key={f.key}>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded border font-medium",
                  padCls,
                  TONE_CLS[f.tone],
                )}
              >
                <Icon className={iconSize} />
                <span className="opacity-80">{f.label}:</span>
                <span className="font-mono tabular">{f.short}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-[260px]">
              <div className="text-[11px] font-semibold mb-0.5">{f.label}</div>
              <div className="text-[11px] text-muted-foreground">{f.detail}</div>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
