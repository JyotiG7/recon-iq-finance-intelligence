import { useMemo } from "react";
import { motion } from "framer-motion";
import { ShieldAlert, ShieldCheck, Shield, Zap, Users, AlertTriangle, Clock4, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { entities, reconciliations, exceptions } from "@/lib/mock/data";
import { fmtCurrency } from "@/lib/format";

type RiskTier = "low" | "elevated" | "high" | "critical";

interface RiskMeta {
  tier: RiskTier;
  label: string;
  tone: "success" | "warning" | "danger";
  cls: string;
  Icon: typeof Shield;
  message: string;
}

function classifyRisk(score: number): RiskMeta {
  if (score >= 75)
    return { tier: "critical", label: "Critical", tone: "danger", cls: "border-danger/40 bg-danger/10 text-danger", Icon: ShieldAlert, message: "Multiple SLA breaches and aged items — board attention required." };
  if (score >= 50)
    return { tier: "high", label: "High", tone: "danger", cls: "border-danger/30 bg-danger/5 text-danger", Icon: ShieldAlert, message: "Delayed reconciliations driving exposure — escalate to entity owners." };
  if (score >= 25)
    return { tier: "elevated", label: "Elevated", tone: "warning", cls: "border-warning/40 bg-warning/10 text-warning", Icon: Shield, message: "Some entities trending late — close out aged items this week." };
  return { tier: "low", label: "Low", tone: "success", cls: "border-success/40 bg-success/10 text-success", Icon: ShieldCheck, message: "On-track for on-time close — maintain current cadence." };
}

const BUCKETS = [
  { key: "0-30", label: "0–30 days", min: 0, max: 30 },
  { key: "30-60", label: "30–60 days", min: 30, max: 60 },
  { key: "60-90", label: "60–90 days", min: 60, max: 90 },
  { key: "90+", label: "90+ days", min: 90, max: Infinity },
] as const;

const ROOT_CAUSE_LABEL: Record<string, string> = {
  timing: "Timing differences",
  missing_entry: "Missing entries",
  fx_revaluation: "FX revaluation",
  duplicate: "Duplicate postings",
  reference_mismatch: "Reference mismatch",
  amount_variance: "Amount variance",
};

export function CfoBoardPanel() {
  const data = useMemo(() => {
    // Reconciliation completion % by entity
    const byEntity = entities.map((e) => {
      const recs = reconciliations.filter((r) => r.entity === e.code);
      const matched = recs.reduce((a, r) => a + r.matched, 0);
      const total = recs.reduce((a, r) => a + r.total, 0);
      const done = recs.filter((r) => r.status === "complete").length;
      const breach = recs.filter((r) => r.hoursToSla < 0).length;
      const exc = recs.reduce((a, r) => a + r.exceptions, 0);
      return {
        code: e.code,
        flag: e.flag,
        name: e.name,
        completion: total ? Math.round((matched / total) * 100) : 0,
        recsDone: done,
        recsTotal: recs.length,
        breach,
        exc,
      };
    }).sort((a, b) => a.completion - b.completion);

    // Auto-match rate + manual effort %
    const totalTx = reconciliations.reduce((a, r) => a + r.total, 0) || 1;
    const matchedTx = reconciliations.reduce((a, r) => a + r.matched, 0);
    const exceptionTx = reconciliations.reduce((a, r) => a + r.exceptions, 0);
    const autoMatchRate = (matchedTx / totalTx) * 100;
    const manualEffort = ((exceptionTx + (totalTx - matchedTx - exceptionTx)) / totalTx) * 100;

    // Aging buckets — derived from exception ageDays + a synthetic accelerator
    // (ageDays is small in the seed so multiply against priority weight)
    const PRIORITY_WEIGHT: Record<string, number> = { critical: 30, high: 18, medium: 8, low: 3 };
    const aged = exceptions.map((e) => ({
      ...e,
      effectiveAge: e.ageDays + (PRIORITY_WEIGHT[e.priority] ?? 0),
    }));
    const buckets = BUCKETS.map((b) => {
      const items = aged.filter((e) => e.effectiveAge >= b.min && e.effectiveAge < b.max);
      return {
        ...b,
        count: items.length,
        impact: items.reduce((s, e) => s + (e.impact || 0), 0),
      };
    });
    const bucketMax = Math.max(...buckets.map((b) => b.count), 1);

    // Top exception drivers
    const drivers = Object.entries(
      exceptions.reduce<Record<string, { count: number; impact: number }>>((acc, e) => {
        const k = e.rootCause;
        if (!acc[k]) acc[k] = { count: 0, impact: 0 };
        acc[k].count += 1;
        acc[k].impact += e.impact || 0;
        return acc;
      }, {}),
    )
      .map(([k, v]) => ({ key: k, label: ROOT_CAUSE_LABEL[k] ?? k, ...v }))
      .sort((a, b) => b.impact - a.impact)
      .slice(0, 4);
    const driverMax = Math.max(...drivers.map((d) => d.impact), 1);

    // Risk score (0..100) — composite of breaches + aged buckets + low completion
    const slaBreaches = reconciliations.filter((r) => r.hoursToSla < 0).length;
    const aged60 = buckets.find((b) => b.key === "60-90")!.count + buckets.find((b) => b.key === "90+")!.count;
    const lowCompletion = byEntity.filter((b) => b.completion < 80).length;
    const riskScore = Math.min(100, slaBreaches * 18 + aged60 * 12 + lowCompletion * 9);
    const risk = classifyRisk(riskScore);

    return {
      byEntity, autoMatchRate, manualEffort, buckets, bucketMax,
      drivers, driverMax, riskScore, risk,
      slaBreaches, aged60, lowCompletion,
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden"
    >
      {/* Header + risk indicator */}
      <div className="p-4 border-b border-border flex items-start gap-4 flex-wrap">
        <div className="flex-1 min-w-[200px]">
          <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">CFO Board View</div>
          <div className="font-display text-lg font-semibold mt-0.5">Decision-grade close metrics</div>
          <div className="text-[12px] text-muted-foreground mt-0.5">Completion · aging · drivers · effort — sized for board discussion.</div>
        </div>
        <div className={cn("rounded-lg border p-3 min-w-[260px]", data.risk.cls)}>
          <div className="flex items-center gap-2">
            <data.risk.Icon className="size-4" />
            <div className="text-[10px] uppercase tracking-wider font-semibold">Delayed-recon risk</div>
            <span className="ml-auto font-display text-xl font-bold tabular leading-none">{data.risk.label}</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-surface-3 overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full",
                data.risk.tone === "danger" ? "bg-danger" : data.risk.tone === "warning" ? "bg-warning" : "bg-success",
              )}
              style={{ width: `${Math.max(8, data.riskScore)}%` }}
            />
          </div>
          <div className="text-[11px] mt-1.5 opacity-80">{data.risk.message}</div>
          <div className="text-[10px] mt-1 font-mono opacity-70">
            {data.slaBreaches} SLA · {data.aged60} aged 60d+ · {data.lowCompletion} entities &lt; 80%
          </div>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border border-b border-border">
        <BoardKpi
          icon={Zap}
          label="Auto-match rate"
          value={`${data.autoMatchRate.toFixed(1)}%`}
          tone="ai"
          hint="Straight-through processing"
        />
        <BoardKpi
          icon={Users}
          label="Manual effort"
          value={`${data.manualEffort.toFixed(1)}%`}
          tone={data.manualEffort > 15 ? "warning" : "muted"}
          hint="Items needing human touch"
        />
        <BoardKpi
          icon={Clock4}
          label="SLA breaches"
          value={String(data.slaBreaches)}
          tone={data.slaBreaches > 1 ? "danger" : "success"}
          hint="Reconciliations past due"
        />
        <BoardKpi
          icon={TrendingUp}
          label="Aged exposure"
          value={fmtCurrency(
            data.buckets.filter((b) => b.min >= 30).reduce((s, b) => s + b.impact, 0),
            "USD",
            true,
          )}
          tone="warning"
          hint="Open > 30 days"
        />
      </div>

      {/* Body grid */}
      <div className="grid grid-cols-12 gap-px bg-border">
        {/* Completion by entity */}
        <div className="col-span-12 lg:col-span-5 bg-surface-1 p-4">
          <SectionTitle>Completion by entity</SectionTitle>
          <ul className="mt-3 space-y-2.5">
            {data.byEntity.map((b) => {
              const tone = b.completion >= 90 ? "success" : b.completion >= 70 ? "warning" : "danger";
              return (
                <li key={b.code} className="flex items-center gap-3">
                  <div className="flex items-center gap-2 w-[140px] min-w-0">
                    <span className="text-base shrink-0">{b.flag}</span>
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium truncate">{b.name}</div>
                      <div className="text-[10px] text-muted-foreground">{b.recsDone}/{b.recsTotal} recons</div>
                    </div>
                  </div>
                  <div className="flex-1 h-2 rounded-full bg-surface-3 overflow-hidden relative">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        tone === "success" ? "bg-success" : tone === "warning" ? "bg-warning" : "bg-danger",
                      )}
                      style={{ width: `${b.completion}%` }}
                    />
                  </div>
                  <div className={cn(
                    "text-[12px] font-mono tabular w-12 text-right",
                    tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-danger",
                  )}>
                    {b.completion}%
                  </div>
                  {b.breach > 0 && (
                    <span className="text-[9px] font-bold uppercase px-1 py-0.5 rounded bg-danger/10 text-danger" title="SLA breach">
                      SLA
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Aging buckets */}
        <div className="col-span-12 lg:col-span-4 bg-surface-1 p-4">
          <SectionTitle>Aging — open exceptions</SectionTitle>
          <div className="mt-3 space-y-2.5">
            {data.buckets.map((b) => {
              const tone = b.min >= 90 ? "danger" : b.min >= 60 ? "danger" : b.min >= 30 ? "warning" : "success";
              const w = (b.count / data.bucketMax) * 100;
              return (
                <div key={b.key}>
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-muted-foreground">{b.label}</span>
                    <span className="font-mono tabular">
                      <span className="font-semibold">{b.count}</span>
                      <span className="text-muted-foreground"> · {fmtCurrency(b.impact, "USD", true)}</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-3 mt-1 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        tone === "success" ? "bg-success" : tone === "warning" ? "bg-warning" : "bg-danger",
                      )}
                      style={{ width: `${Math.max(4, w)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top exception drivers */}
        <div className="col-span-12 lg:col-span-3 bg-surface-1 p-4">
          <SectionTitle>Top exception drivers</SectionTitle>
          <ul className="mt-3 space-y-2.5">
            {data.drivers.map((d) => {
              const w = (d.impact / data.driverMax) * 100;
              return (
                <li key={d.key}>
                  <div className="flex items-center gap-2 text-[12px]">
                    <AlertTriangle className="size-3 text-warning shrink-0" />
                    <span className="font-medium truncate flex-1">{d.label}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">×{d.count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-3 mt-1 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-warning to-danger" style={{ width: `${Math.max(6, w)}%` }} />
                  </div>
                  <div className="text-[10.5px] font-mono text-muted-foreground mt-0.5">{fmtCurrency(d.impact, "USD", true)}</div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </motion.div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground font-medium">
      {children}
    </div>
  );
}

function BoardKpi({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof Shield;
  label: string;
  value: string;
  hint: string;
  tone: "ai" | "warning" | "danger" | "success" | "muted";
}) {
  const cls = {
    ai: "text-ai",
    warning: "text-warning",
    danger: "text-danger",
    success: "text-success",
    muted: "text-foreground",
  }[tone];
  const bg = {
    ai: "bg-ai/10",
    warning: "bg-warning/10",
    danger: "bg-danger/10",
    success: "bg-success/10",
    muted: "bg-surface-2",
  }[tone];
  return (
    <div className="bg-surface-1 p-4 flex items-center gap-3">
      <span className={cn("size-9 rounded-lg grid place-items-center shrink-0", bg)}>
        <Icon className={cn("size-4", cls)} />
      </span>
      <div className="min-w-0">
        <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">{label}</div>
        <div className={cn("font-display text-xl font-bold tabular leading-tight", cls)}>{value}</div>
        <div className="text-[10.5px] text-muted-foreground truncate">{hint}</div>
      </div>
    </div>
  );
}
