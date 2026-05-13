import { useMemo } from "react";
import { motion } from "framer-motion";
import { HeartPulse, AlertTriangle, GitBranch, TrendingDown, Zap, Scale } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useMatchRules } from "@/lib/stores/matchRules";
import { useRuleTelemetry } from "@/lib/stores/ruleTelemetry";
import { scoreRule, portfolioHealth, BAND_LABEL, BAND_TONE } from "@/lib/recon/ruleHealth";
import { cn } from "@/lib/utils";

const FLAG_META = {
  low_accuracy: { label: "Low accuracy", icon: TrendingDown, tone: "text-destructive" },
  high_override: { label: "High override", icon: Scale, tone: "text-warning" },
  inefficient: { label: "Inefficient", icon: Zap, tone: "text-warning" },
  conflicting: { label: "Conflicting", icon: GitBranch, tone: "text-destructive" },
  stale: { label: "Stale", icon: AlertTriangle, tone: "text-muted-foreground" },
} as const;

export function RuleHealthPanel() {
  const rules = useMatchRules((s) => s.rules);
  const telemetry = useRuleTelemetry((s) => s.byRule);

  const healths = useMemo(
    () => rules.map((r) => scoreRule(r, telemetry[r.id])),
    [rules, telemetry],
  );
  const portfolio = useMemo(() => portfolioHealth(rules, healths), [rules, healths]);

  const ranked = useMemo(
    () => rules.map((r) => ({ rule: r, health: healths.find((h) => h.ruleId === r.id)! }))
      .sort((a, b) => a.health.score - b.health.score),
    [rules, healths],
  );

  const conflictsById = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of portfolio.conflicts) {
      m.set(c.a, [...(m.get(c.a) || []), c.reason]);
      m.set(c.b, [...(m.get(c.b) || []), c.reason]);
    }
    return m;
  }, [portfolio.conflicts]);

  return (
    <Card className="p-4 mt-4">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-md bg-primary/10 flex items-center justify-center">
            <HeartPulse className="size-4 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-base">Validation & Learning</h2>
            <p className="text-xs text-muted-foreground">
              Per-rule usage, success, and override tracking. Continuous improvement signals — no auto-changes.
            </p>
          </div>
        </div>
      </div>

      {/* Portfolio summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        <div className="rounded-md border p-3 col-span-2 md:col-span-1 bg-gradient-to-br from-primary/5 to-transparent">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Portfolio Health</div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold">{portfolio.overallScore}</span>
            <span className="text-xs text-muted-foreground">/ 100</span>
          </div>
          <Progress value={portfolio.overallScore} className="h-1.5 mt-2" />
        </div>
        <SummaryStat label="Healthy" value={portfolio.healthy} total={portfolio.totalRules} tone="success" />
        <SummaryStat label="At risk" value={portfolio.atRisk} total={portfolio.totalRules} tone="destructive" />
        <SummaryStat label="Unused" value={portfolio.unused} total={portfolio.totalRules} tone="muted" />
        <SummaryStat label="Conflicts" value={portfolio.conflicts.length} total={portfolio.totalRules} tone="warning" />
      </div>

      {/* Per-rule list ranked worst first */}
      <div className="space-y-2">
        {ranked.map(({ rule, health }, i) => {
          const conflictsForRule = conflictsById.get(rule.id) || [];
          const allFlags = [
            ...health.flags,
            ...conflictsForRule.map((c) => ({ kind: "conflicting" as const, message: c })),
          ];
          return (
            <motion.div
              key={rule.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: i * 0.02 }}
              className="rounded-md border p-3"
            >
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={cn("text-[10px] font-bold uppercase px-1.5 rounded border", BAND_TONE[health.band])}>
                      {BAND_LABEL[health.band]} · {health.score}
                    </span>
                    <h3 className="text-sm font-medium truncate">{rule.name}</h3>
                    {!rule.enabled && <Badge variant="outline" className="text-[10px]">Disabled</Badge>}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span>Uses: <span className="text-foreground font-medium">{health.uses.toLocaleString()}</span></span>
                    <span>Success: <span className="text-foreground font-medium">{(health.successRate * 100).toFixed(0)}%</span></span>
                    <span>Override: <span className={cn("font-medium", health.overrideRate > 0.2 ? "text-destructive" : "text-foreground")}>
                      {(health.overrideRate * 100).toFixed(0)}%
                    </span></span>
                    <span>Avg conf: <span className="text-foreground font-medium">{health.avgConfidence.toFixed(0)}</span></span>
                  </div>
                </div>
                <div className="w-32 shrink-0">
                  <Progress value={health.score} className="h-1.5" />
                </div>
              </div>

              {allFlags.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {allFlags.map((f, idx) => {
                    const Meta = FLAG_META[f.kind];
                    return (
                      <li key={idx} className="flex items-start gap-2 text-[11px]">
                        <Meta.icon className={cn("size-3 mt-0.5 shrink-0", Meta.tone)} />
                        <span className="text-muted-foreground">
                          <span className="font-medium text-foreground">{Meta.label}:</span> {f.message}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              {health.weightNudges.length > 0 && (
                <div className="mt-2 rounded bg-ai/5 border border-ai/20 px-2 py-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-ai font-medium mb-0.5">
                    Learning suggestion
                  </div>
                  {health.weightNudges.map((n, idx) => (
                    <div key={idx} className="text-[11px] text-muted-foreground">
                      <span className="font-mono text-foreground">{n.axis}</span> weight{" "}
                      <span className={cn("font-medium", n.delta > 0 ? "text-success" : "text-destructive")}>
                        {n.delta > 0 ? "+" : ""}{n.delta.toFixed(2)}
                      </span>{" "}
                      — {n.why}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      <p className="text-[10px] text-muted-foreground mt-3 italic">
        Health scores update continuously from execution telemetry. Weight nudges are advisory and require human approval to apply.
      </p>
    </Card>
  );
}

function SummaryStat({ label, value, total, tone }: { label: string; value: number; total: number; tone: "success" | "destructive" | "warning" | "muted" }) {
  const toneCls = {
    success: "text-success",
    destructive: "text-destructive",
    warning: "text-warning",
    muted: "text-muted-foreground",
  }[tone];
  return (
    <div className="rounded-md border p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="flex items-baseline gap-1 mt-1">
        <span className={cn("text-xl font-semibold", toneCls)}>{value}</span>
        <span className="text-xs text-muted-foreground">/ {total}</span>
      </div>
    </div>
  );
}
