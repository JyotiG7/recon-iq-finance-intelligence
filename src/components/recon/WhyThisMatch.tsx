import { useState } from "react";
import { ChevronDown, Sparkles, Wrench, History, Gauge, ListChecks, Brain } from "lucide-react";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { MatchFactors, deriveFactors } from "@/components/recon/MatchFactors";
import { trustFromConfidence } from "@/lib/recon/trust";
import { sampleMatches } from "@/lib/mock/data";
import { useInsightFor } from "@/lib/stores/learning";
import type { MatchRow, Transaction } from "@/lib/types";

function transformationsFor(t: Transaction): string[] {
  const out: string[] = [];
  if (t.normalizedRef && t.normalizedRef !== t.reference) {
    const a = t.reference;
    const b = t.normalizedRef;
    if (a.toUpperCase().startsWith("INV-") || a.toUpperCase().startsWith("INV"))
      out.push(`Removed "INV" prefix → ${b}`);
    else if (/[^a-z0-9]/i.test(a) && /^[0-9]+$/.test(b))
      out.push(`Stripped non-numeric chars (regex /[^0-9]/g) → ${b}`);
    else if (a.includes("/")) out.push(`Stripped path prefix "${a.split("/")[0]}/" → ${b}`);
    else out.push(`Normalized "${a}" → "${b}"`);
  }
  return out;
}

function rulesTriggered(m: MatchRow): { label: string; detail: string }[] {
  const out: { label: string; detail: string }[] = [];
  if (m.ruleName) {
    out.push({ label: "user-rule", detail: `Matched by user rule "${m.ruleName}"` });
  }
  const factors = deriveFactors(m);
  const ref = factors.find((f) => f.key === "reference");
  const amt = factors.find((f) => f.key === "amount");
  const date = factors.find((f) => f.key === "date");
  const party = factors.find((f) => f.key === "party");
  if (ref && ref.score >= 0.99) out.push({ label: "exact-reference", detail: "Reference matches after normalization" });
  else if (ref && ref.score >= 0.6) out.push({ label: "fuzzy-reference", detail: `Levenshtein similarity ${Math.round(ref.score * 100)}%` });
  if (amt && amt.score >= 0.99) out.push({ label: "amount-exact", detail: "Sum of A side equals sum of B side" });
  else if (amt && amt.score >= 0.85) out.push({ label: "amount-tolerance", detail: "Within configured amount tolerance" });
  if (date && date.score > 0) out.push({ label: "date-window", detail: "Posting dates within 7-day window" });
  if (party && party.score >= 0.6) out.push({ label: "party-token-set", detail: `Party token Jaccard ${Math.round(party.score * 100)}%` });
  if (m.type === "many_to_one" || m.type === "one_to_many" || m.type === "many_to_many")
    out.push({ label: "sum-grouping", detail: "Multiple legs aggregated to satisfy invoice total" });
  return out;
}

function historicalPattern(m: MatchRow): string | null {
  if (m.type !== "fuzzy" && m.type !== "suggested") return null;
  const party = m.aSide[0]?.party || m.bSide[0]?.party;
  if (!party) return null;
  const seen = sampleMatches.filter(
    (x) => x.id !== m.id && (x.aSide[0]?.party === party || x.bSide[0]?.party === party),
  ).length;
  if (seen <= 0) return null;
  return `Similar pattern seen ${seen}× before for ${party} — model has learned this normalization.`;
}

function Section({
  icon: Icon,
  title,
  count,
  defaultOpen = false,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border border-border bg-surface-2/40">
      <CollapsibleTrigger className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-surface-2/80 transition-colors rounded-lg">
        <Icon className="size-3.5 text-ai" />
        <span className="text-[12px] font-medium">{title}</span>
        {typeof count === "number" && (
          <span className="text-[10px] font-mono text-muted-foreground">{count}</span>
        )}
        <ChevronDown className={cn("ml-auto size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-3 pb-3 pt-1">{children}</CollapsibleContent>
    </Collapsible>
  );
}

export function WhyThisMatch({ match }: { match: MatchRow }) {
  const trust = trustFromConfidence(match.confidence);
  const factors = deriveFactors(match);
  const rules = rulesTriggered(match);
  const transforms = [...match.aSide.flatMap(transformationsFor), ...match.bSide.flatMap(transformationsFor)];
  const history = historicalPattern(match);
  const insight = useInsightFor(match);

  return (
    <div className="space-y-3">
      {/* Verdict */}
      <div className={cn("rounded-lg border p-3", trust.cls)}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider opacity-80">Confidence verdict</div>
            <div className="font-display text-2xl font-bold tabular leading-tight">{match.confidence}%</div>
            <div className="text-[12px] opacity-90">{trust.label} · {trust.action}</div>
          </div>
          <Sparkles className="size-5 opacity-70" />
        </div>
      </div>

      <Section icon={Gauge} title="Matching factors" count={factors.length} defaultOpen>
        <div className="space-y-2 mt-2">
          {factors.map((f) => (
            <div key={f.key}>
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium">{f.label}</span>
                <span className="font-mono text-muted-foreground">{f.detail}</span>
              </div>
              <div className="h-1.5 rounded-full bg-surface-3 mt-1 overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full",
                    f.tone === "success" ? "bg-success" :
                    f.tone === "warning" ? "bg-warning" :
                    f.tone === "danger" ? "bg-danger" : "bg-muted",
                  )}
                  style={{ width: `${Math.max(4, f.score * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section icon={ListChecks} title="Rules triggered" count={rules.length + match.reasoning.length}>
        <ul className="space-y-1.5 mt-1">
          {rules.map((r, i) => (
            <li key={i} className="text-[12px] flex gap-2">
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-ai/10 text-ai border border-ai/20 shrink-0 self-start">{r.label}</span>
              <span className="text-foreground/80">{r.detail}</span>
            </li>
          ))}
          {match.reasoning.map((r, i) => (
            <li key={`r-${i}`} className="text-[12px] text-muted-foreground pl-1">• {r}</li>
          ))}
        </ul>
      </Section>

      <Section icon={Wrench} title="Transformations applied" count={transforms.length}>
        {transforms.length === 0 ? (
          <div className="text-[12px] text-muted-foreground">No normalization applied — references matched as-is.</div>
        ) : (
          <ul className="space-y-1 mt-1">
            {transforms.map((t, i) => (
              <li key={i} className="text-[12px] font-mono text-foreground/80">→ {t}</li>
            ))}
          </ul>
        )}
      </Section>

      {insight.message && (
        <Section icon={Brain} title="Learned from past matches" defaultOpen>
          <div className="text-[12px] text-foreground/80 mt-1">{insight.message}</div>
          {(insight.accepted > 0 || insight.repeatCount > 0) && (
            <div className="text-[11px] text-muted-foreground mt-1.5 flex gap-3">
              {insight.accepted > 0 && <span>Vendor accepts: <span className="font-mono text-success">{insight.accepted}</span></span>}
              {insight.repeatCount > 0 && <span>Pattern repeats: <span className="font-mono text-ai">{insight.repeatCount}</span></span>}
              {insight.transformLearned && <span className="text-ai">✓ Transformation learned</span>}
            </div>
          )}
        </Section>
      )}

      {history && !insight.message && (
        <Section icon={History} title="Historical pattern" defaultOpen>
          <div className="text-[12px] text-foreground/80 mt-1">{history}</div>
        </Section>
      )}
    </div>
  );
}
