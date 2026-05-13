import { Fragment, useMemo, useState } from "react";
import { Play, Sparkles, CheckCircle2, XCircle, ChevronDown, ChevronRight, Wand2, Shield, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useMatchRules } from "@/lib/stores/matchRules";
import { useRuleTelemetry } from "@/lib/stores/ruleTelemetry";
import { sampleTransactionsA, sampleTransactionsB } from "@/lib/mock/data";
import { runRuleEngine, confidenceBand, type ExecResult, type ExecSummary } from "@/lib/recon/ruleEngine";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

const BAND_TONE: Record<string, string> = {
  high: "bg-success/15 text-success border-success/30",
  medium: "bg-warning/15 text-warning border-warning/30",
  low: "bg-destructive/15 text-destructive border-destructive/30",
  none: "bg-muted text-muted-foreground border-border",
};

export function ExecutionPanel() {
  const rules = useMatchRules((s) => s.rules);
  const recordBatch = useRuleTelemetry((s) => s.recordBatch);
  const [summary, setSummary] = useState<ExecSummary | null>(null);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggleRow = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const enabledCount = useMemo(() => rules.filter((r) => r.enabled).length, [rules]);

  async function execute() {
    setRunning(true);
    // Small async hop so UI can show running state
    await new Promise((r) => setTimeout(r, 250));
    const out = runRuleEngine(rules, sampleTransactionsA, sampleTransactionsB);
    recordBatch(
      out.results
        .filter((r) => r.ruleId)
        .map((r) => ({ ruleId: r.ruleId!, confidence: r.confidence })),
    );
    setSummary(out);
    setRunning(false);
    toast({
      title: "Engine run complete",
      description: `${out.matched} matched, ${out.unmatched} unmatched · avg ${out.avgConfidence}%`,
    });
  }

  return (
    <Card className="p-4 mt-4">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-base">Execution Engine</h2>
            <Badge variant="outline" className="text-[10px]">Deterministic-first</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Runs {enabledCount} active rule{enabledCount === 1 ? "" : "s"} in priority order against the sample dataset
            ({sampleTransactionsA.length} A × {sampleTransactionsB.length} B).
          </p>
        </div>
        <Button onClick={execute} disabled={running || enabledCount === 0} className="gap-1.5">
          <Play className="size-4" /> {running ? "Running…" : "Test Run"}
        </Button>
      </div>

      {summary && (
        <Tabs defaultValue="results" className="mt-2">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
            <Stat label="Matched" value={`${summary.matched} / ${summary.results.length}`} tone="success" />
            <Stat label="Unmatched" value={String(summary.unmatched)} tone={summary.unmatched ? "warning" : "muted"} />
            <Stat label="Avg confidence" value={`${summary.avgConfidence}%`} />
            <Stat label="Rules used" value={String(summary.byRule.length)} />
          </div>

          <TabsList>
            <TabsTrigger value="results">Match results</TabsTrigger>
            <TabsTrigger value="byrule">By rule</TabsTrigger>
          </TabsList>

          <TabsContent value="results" className="mt-3">
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="w-6 p-2"></th>
                    <th className="text-left p-2 font-medium">A side</th>
                    <th className="text-left p-2 font-medium">B side</th>
                    <th className="text-left p-2 font-medium">Rule used</th>
                    <th className="text-left p-2 font-medium w-[180px]">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.results.map((r) => {
                    const band = confidenceBand(r.confidence);
                    const isOpen = expanded.has(r.a.id);
                    return (
                      <Fragment key={r.a.id}>
                        <tr className="border-t hover:bg-muted/20 cursor-pointer" onClick={() => toggleRow(r.a.id)}>
                          <td className="p-2 text-muted-foreground">
                            {isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                          </td>
                          <td className="p-2">
                            <div className="font-mono">{r.a.reference}</div>
                            <div className="text-muted-foreground">{r.a.party} · ${r.a.amount.toLocaleString()}</div>
                          </td>
                          <td className="p-2">
                            {r.b ? (
                              <>
                                <div className="font-mono">{r.b.reference}</div>
                                <div className="text-muted-foreground">{r.b.party} · ${r.b.amount.toLocaleString()}</div>
                              </>
                            ) : (
                              <span className="text-muted-foreground italic">— no candidate</span>
                            )}
                          </td>
                          <td className="p-2">
                            {r.ruleName ? (
                              <div className="flex items-center gap-1.5">
                                {r.ruleType === "transformation" || r.ruleType === "aggregation" ? (
                                  <Sparkles className="size-3 text-ai" />
                                ) : (
                                  <CheckCircle2 className="size-3 text-success" />
                                )}
                                <span className="truncate max-w-[180px]">{r.ruleName}</span>
                                <Badge variant="outline" className="text-[9px]">{r.ruleType}</Badge>
                              </div>
                            ) : (
                              <span className="flex items-center gap-1 text-muted-foreground">
                                <XCircle className="size-3" /> none
                              </span>
                            )}
                          </td>
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              <Progress value={r.confidence} className="h-1.5 flex-1" />
                              <span className={cn("text-[10px] font-bold uppercase px-1.5 rounded border", BAND_TONE[band])}>
                                {r.confidence}%
                              </span>
                            </div>
                            <div className="text-[10px] text-muted-foreground mt-0.5">
                              ref {r.scores.reference} · amt {r.scores.amount} · date {r.scores.date}
                            </div>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="border-t bg-muted/10">
                            <td></td>
                            <td colSpan={4} className="p-3">
                              <TraceDetail result={r} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="byrule" className="mt-3 space-y-2">
            {summary.byRule.map((r) => (
              <div key={r.ruleId} className="flex items-center gap-3 p-2 border rounded-md">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{r.ruleName}</div>
                  <div className="text-[11px] text-muted-foreground">{r.hits} match{r.hits === 1 ? "" : "es"}</div>
                </div>
                <div className="w-40">
                  <Progress value={r.avgConfidence} className="h-1.5" />
                </div>
                <span className="text-xs font-semibold w-10 text-right">{r.avgConfidence}%</span>
              </div>
            ))}
            {summary.byRule.length === 0 && (
              <div className="text-center text-sm text-muted-foreground py-6">No rules produced matches.</div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {!summary && (
        <div className="text-center text-xs text-muted-foreground py-6 border border-dashed rounded-md">
          Click <span className="font-medium text-foreground">Test Run</span> to execute the rule engine and see scored results.
        </div>
      )}
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "success" | "warning" | "muted" }) {
  return (
    <Card className="p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn(
        "text-lg font-semibold mt-0.5",
        tone === "success" && "text-success",
        tone === "warning" && "text-warning",
        tone === "muted" && "text-muted-foreground",
      )}>{value}</div>
    </Card>
  );
}

function TraceDetail({ result }: { result: ExecResult }) {
  const { trace, ruleName, ruleType, confidence, b } = result;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Badge variant="secondary" className="gap-1">
          <Wand2 className="size-3" /> Why this match?
        </Badge>
        {ruleName ? (
          <span className="text-xs">
            <span className="text-muted-foreground">Rule:</span>{" "}
            <span className="font-medium">{ruleName}</span>{" "}
            <Badge variant="outline" className="text-[9px] ml-1">{ruleType}</Badge>
            {trace.rulePriority && (
              <Badge variant="outline" className="text-[9px] ml-1 capitalize">{trace.rulePriority} priority</Badge>
            )}
            {trace.ruleScope && (
              <Badge variant="outline" className="text-[9px] ml-1">
                {trace.ruleScope}{trace.ruleScopeTarget ? `: ${trace.ruleScopeTarget}` : ""}
              </Badge>
            )}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">No rule produced an acceptable candidate.</span>
        )}
        <span className="ml-auto text-[11px] text-muted-foreground">
          Threshold ≥ {trace.threshold}% · scored {confidence}% · {trace.candidatesEvaluated} candidate{trace.candidatesEvaluated === 1 ? "" : "s"} evaluated
        </span>
      </div>

      {trace.transformations.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
            <Sparkles className="size-3" /> Transformations applied
          </div>
          <div className="space-y-1">
            {trace.transformations.map((t, i) => (
              <div key={i} className="text-[11px] font-mono bg-background border rounded px-2 py-1">
                <div className="text-muted-foreground text-[10px]">op: {t.op}</div>
                <div>A: <span className="text-muted-foreground">{t.aRaw}</span> → <span className="text-foreground">{t.aOut}</span></div>
                <div>B: <span className="text-muted-foreground">{t.bRaw}</span> → <span className="text-foreground">{t.bOut}</span></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {trace.signals.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
            <Activity className="size-3" /> Matching signals
          </div>
          <div className="grid gap-1">
            {trace.signals.map((s) => (
              <div key={s.label} className="grid grid-cols-[1fr_auto_120px_auto] items-center gap-2 text-[11px]">
                <div>
                  <span className="font-medium">{s.label}</span>
                  <span className="text-muted-foreground ml-1">· {s.detail}</span>
                </div>
                <span className="text-muted-foreground tabular-nums">w {(s.weight * 100).toFixed(0)}%</span>
                <Progress value={s.score} className="h-1.5" />
                <span className="tabular-nums font-semibold w-14 text-right">
                  {s.score}% <span className="text-muted-foreground font-normal">→ +{s.contribution}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {trace.gates.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
            <Shield className="size-3" /> Hard gates
          </div>
          <div className="flex flex-wrap gap-1.5">
            {trace.gates.map((g) => (
              <Badge
                key={g.label}
                variant="outline"
                className={cn(
                  "text-[10px] gap-1",
                  g.passed ? "border-success/40 text-success" : "border-destructive/40 text-destructive",
                )}
              >
                {g.passed ? <CheckCircle2 className="size-2.5" /> : <XCircle className="size-2.5" />}
                {g.label}: {g.detail}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {trace.competingCandidates.length > 1 && (
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
            Competing candidates
          </div>
          <div className="flex flex-wrap gap-1.5">
            {trace.competingCandidates.map((c) => (
              <Badge
                key={c.bId}
                variant="outline"
                className={cn(
                  "text-[10px] font-mono",
                  b && c.bId === b.id && "border-success/50 bg-success/10 text-success",
                )}
              >
                {c.bRef} · {c.composite}%
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
