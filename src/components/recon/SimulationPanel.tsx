import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { FlaskConical, Play, TrendingUp, TrendingDown, Minus, ShieldCheck, AlertTriangle, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useMatchRules, type MatchRule } from "@/lib/stores/matchRules";
import { sampleTransactionsA, sampleTransactionsB } from "@/lib/mock/data";
import { runRuleEngine, confidenceBand, type ExecResult, type ExecSummary } from "@/lib/recon/ruleEngine";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface SimResult {
  rule: MatchRule;
  baseline: ExecSummary;
  candidate: ExecSummary;
  newMatches: ExecResult[];
  changedMatches: { a: string; before: string; after: string; delta: number }[];
  lostMatches: ExecResult[];
  attributedHits: number;
  highConfHits: number;
  accuracy: number; // 0-100
  impact: {
    matchedDelta: number;
    confidenceDelta: number;
    unmatchedDelta: number;
    coverageBefore: number;
    coverageAfter: number;
  };
}

function summarize(rules: MatchRule[]): ExecSummary {
  return runRuleEngine(rules, sampleTransactionsA, sampleTransactionsB);
}

export function SimulationPanel() {
  const rules = useMatchRules((s) => s.rules);
  const [selectedId, setSelectedId] = useState<string>(rules[0]?.id ?? "");
  const [includeDisabled, setIncludeDisabled] = useState(true);
  const [running, setRunning] = useState(false);
  const [sim, setSim] = useState<SimResult | null>(null);

  const selected = rules.find((r) => r.id === selectedId);

  async function runSimulation() {
    if (!selected) return;
    setRunning(true);
    await new Promise((r) => setTimeout(r, 250));

    // Baseline: all enabled rules EXCEPT the selected one
    const baselineRules = rules.filter((r) => r.enabled && r.id !== selected.id);
    // Candidate: baseline + selected (forced enabled if includeDisabled)
    const candidateRules = includeDisabled
      ? [...baselineRules, { ...selected, enabled: true }]
      : selected.enabled
        ? [...baselineRules, selected]
        : baselineRules;

    const baseline = summarize(baselineRules);
    const candidate = summarize(candidateRules);

    const baseByA = new Map(baseline.results.map((r) => [r.a.id, r]));
    const candByA = new Map(candidate.results.map((r) => [r.a.id, r]));

    const newMatches: ExecResult[] = [];
    const changedMatches: SimResult["changedMatches"] = [];
    const lostMatches: ExecResult[] = [];

    for (const [aId, c] of candByA) {
      const b = baseByA.get(aId);
      if (!b) continue;
      if (!b.b && c.b) newMatches.push(c);
      else if (b.b && c.b && b.b.id !== c.b.id) {
        changedMatches.push({
          a: c.a.reference || aId,
          before: b.b.reference,
          after: c.b.reference,
          delta: c.confidence - b.confidence,
        });
      } else if (b.b && !c.b) lostMatches.push(b);
    }

    const attributedHits = candidate.results.filter((r) => r.ruleId === selected.id).length;
    const highConfHits = candidate.results.filter(
      (r) => r.ruleId === selected.id && r.confidence >= 80,
    ).length;
    const accuracy = attributedHits ? Math.round((highConfHits / attributedHits) * 100) : 0;

    const coverageBefore = baseline.results.length
      ? Math.round((baseline.matched / baseline.results.length) * 100)
      : 0;
    const coverageAfter = candidate.results.length
      ? Math.round((candidate.matched / candidate.results.length) * 100)
      : 0;

    setSim({
      rule: selected,
      baseline,
      candidate,
      newMatches,
      changedMatches,
      lostMatches,
      attributedHits,
      highConfHits,
      accuracy,
      impact: {
        matchedDelta: candidate.matched - baseline.matched,
        confidenceDelta: candidate.avgConfidence - baseline.avgConfidence,
        unmatchedDelta: candidate.unmatched - baseline.unmatched,
        coverageBefore,
        coverageAfter,
      },
    });
    setRunning(false);
    toast({
      title: "Simulation complete",
      description: `${attributedHits} attributed match${attributedHits === 1 ? "" : "es"} · accuracy ${accuracy}%`,
    });
  }

  return (
    <Card className="p-4 mt-4">
      <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="size-4 text-ai" />
            <h2 className="font-semibold text-base">Rule Simulation</h2>
            <Badge variant="outline" className="text-[10px]">Sandbox</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Test a rule against the historical dataset before deploying. Compares against a baseline run
            without this rule active.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 mb-4">
        <div className="flex-1 min-w-[220px]">
          <Label className="text-xs text-muted-foreground">Rule under test</Label>
          <Select value={selectedId} onValueChange={setSelectedId}>
            <SelectTrigger className="mt-1"><SelectValue placeholder="Pick a rule" /></SelectTrigger>
            <SelectContent>
              {rules.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name} {!r.enabled && "(disabled)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 pb-2">
          <Switch id="include-disabled" checked={includeDisabled} onCheckedChange={setIncludeDisabled} />
          <Label htmlFor="include-disabled" className="text-xs">Force-enable for sim</Label>
        </div>
        <Button onClick={runSimulation} disabled={!selected || running} className="gap-1.5">
          <Play className="size-4" /> {running ? "Simulating…" : "Run Simulation"}
        </Button>
      </div>

      {!sim && (
        <div className="text-center text-xs text-muted-foreground py-8 border border-dashed rounded-md">
          Pick a rule and click <span className="font-medium">Run Simulation</span> to preview its impact safely.
        </div>
      )}

      {sim && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat
              label="Matches generated"
              value={String(sim.attributedHits)}
              hint={`${sim.newMatches.length} net new`}
            />
            <Stat
              label="Accuracy"
              value={`${sim.accuracy}%`}
              hint={`${sim.highConfHits}/${sim.attributedHits} ≥ 80% conf`}
              tone={sim.accuracy >= 80 ? "success" : sim.accuracy >= 60 ? "warning" : "destructive"}
            />
            <DeltaStat
              label="Coverage"
              before={`${sim.impact.coverageBefore}%`}
              after={`${sim.impact.coverageAfter}%`}
              delta={sim.impact.coverageAfter - sim.impact.coverageBefore}
              suffix="pp"
            />
            <DeltaStat
              label="Avg confidence"
              before={`${sim.baseline.avgConfidence}%`}
              after={`${sim.candidate.avgConfidence}%`}
              delta={sim.impact.confidenceDelta}
              suffix="pp"
            />
          </div>

          {/* Coverage bar */}
          <div className="rounded-md border p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium">Reconciliation coverage</span>
              <span className="text-[11px] text-muted-foreground">
                {sim.candidate.matched} of {sim.candidate.results.length} A-side records matched
              </span>
            </div>
            <Progress value={sim.impact.coverageAfter} className="h-2" />
            <div className="flex items-center justify-between mt-2 text-[11px] text-muted-foreground">
              <span>Baseline {sim.impact.coverageBefore}%</span>
              <span className="flex items-center gap-1">
                Δ
                <DeltaIcon delta={sim.impact.coverageAfter - sim.impact.coverageBefore} />
                {Math.abs(sim.impact.coverageAfter - sim.impact.coverageBefore)}pp
              </span>
              <span>With rule {sim.impact.coverageAfter}%</span>
            </div>
          </div>

          {/* New matches */}
          <div className="grid md:grid-cols-2 gap-3">
            <ImpactList
              icon={<ShieldCheck className="size-4 text-success" />}
              title="New matches gained"
              empty="No additional matches produced."
              count={sim.newMatches.length}
            >
              {sim.newMatches.slice(0, 6).map((r) => (
                <li key={r.a.id} className="flex items-center justify-between text-xs py-1.5 border-b last:border-0">
                  <span className="truncate flex items-center gap-1.5">
                    <code className="text-foreground">{r.a.reference}</code>
                    <ArrowRight className="size-3 text-muted-foreground" />
                    <code className="text-foreground">{r.b?.reference}</code>
                  </span>
                  <ConfBadge c={r.confidence} />
                </li>
              ))}
            </ImpactList>

            <ImpactList
              icon={<AlertTriangle className="size-4 text-warning" />}
              title="Conflicts / re-routes"
              empty="No matches were stolen from other rules."
              count={sim.changedMatches.length + sim.lostMatches.length}
            >
              {sim.changedMatches.slice(0, 6).map((c, i) => (
                <li key={i} className="flex items-center justify-between text-xs py-1.5 border-b last:border-0">
                  <span className="truncate">
                    <code>{c.a}</code>: {c.before} → <span className="text-foreground">{c.after}</span>
                  </span>
                  <span className={cn("text-[10px] font-medium", c.delta >= 0 ? "text-success" : "text-destructive")}>
                    {c.delta >= 0 ? "+" : ""}{c.delta}pp
                  </span>
                </li>
              ))}
              {sim.lostMatches.slice(0, 3).map((r) => (
                <li key={`lost-${r.a.id}`} className="flex items-center justify-between text-xs py-1.5 border-b last:border-0">
                  <span className="truncate text-destructive">
                    Lost: <code>{r.a.reference}</code>
                  </span>
                  <Badge variant="outline" className="text-[10px]">regression</Badge>
                </li>
              ))}
            </ImpactList>
          </div>

          {/* Verdict */}
          <Verdict sim={sim} />
        </motion.div>
      )}
    </Card>
  );
}

function Stat({
  label, value, hint, tone,
}: { label: string; value: string; hint?: string; tone?: "success" | "warning" | "destructive" }) {
  const toneClass = tone === "success"
    ? "text-success"
    : tone === "warning"
      ? "text-warning"
      : tone === "destructive"
        ? "text-destructive"
        : "text-foreground";
  return (
    <div className="rounded-md border p-3">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("text-lg font-semibold mt-1", toneClass)}>{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground mt-0.5">{hint}</div>}
    </div>
  );
}

function DeltaStat({
  label, before, after, delta, suffix = "",
}: { label: string; before: string; after: string; delta: number; suffix?: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold mt-1">{after}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
        from {before} <DeltaIcon delta={delta} />
        <span className={cn(delta > 0 ? "text-success" : delta < 0 ? "text-destructive" : "text-muted-foreground")}>
          {delta > 0 ? "+" : ""}{delta}{suffix}
        </span>
      </div>
    </div>
  );
}

function DeltaIcon({ delta }: { delta: number }) {
  if (delta > 0) return <TrendingUp className="size-3 text-success" />;
  if (delta < 0) return <TrendingDown className="size-3 text-destructive" />;
  return <Minus className="size-3 text-muted-foreground" />;
}

function ConfBadge({ c }: { c: number }) {
  const band = confidenceBand(c);
  const tone = band === "high"
    ? "bg-success/15 text-success border-success/30"
    : band === "medium"
      ? "bg-warning/15 text-warning border-warning/30"
      : "bg-destructive/15 text-destructive border-destructive/30";
  return <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", tone)}>{c}%</span>;
}

function ImpactList({
  icon, title, count, empty, children,
}: { icon: React.ReactNode; title: string; count: number; empty: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md border p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-sm font-medium">{icon}{title}</div>
        <Badge variant="secondary" className="text-[10px]">{count}</Badge>
      </div>
      {count === 0 ? (
        <p className="text-xs text-muted-foreground py-2">{empty}</p>
      ) : (
        <ul className="divide-y">{children}</ul>
      )}
    </div>
  );
}

function Verdict({ sim }: { sim: SimResult }) {
  const safe =
    sim.lostMatches.length === 0 &&
    sim.accuracy >= 70 &&
    sim.impact.matchedDelta >= 0 &&
    sim.impact.confidenceDelta >= -2;
  const warn =
    !safe &&
    (sim.lostMatches.length > 0 || sim.accuracy < 60 || sim.impact.confidenceDelta < -5);
  const tone = safe
    ? "border-success/40 bg-success/5"
    : warn
      ? "border-destructive/40 bg-destructive/5"
      : "border-warning/40 bg-warning/5";
  const label = safe ? "Safe to deploy" : warn ? "Hold — review impact" : "Deploy with monitoring";
  return (
    <div className={cn("rounded-md border p-3 flex items-start gap-3", tone)}>
      <ShieldCheck className={cn("size-4 mt-0.5", safe ? "text-success" : warn ? "text-destructive" : "text-warning")} />
      <div className="flex-1">
        <div className="text-sm font-semibold">{label}</div>
        <p className="text-xs text-muted-foreground mt-0.5">
          {safe && "No regressions detected, accuracy is healthy, and coverage is at least preserved."}
          {warn && "This rule causes regressions or low accuracy. Refine conditions or lower priority before enabling."}
          {!safe && !warn && "Mild trade-offs detected. Roll out behind monitoring and review telemetry after the next batch."}
        </p>
      </div>
    </div>
  );
}
