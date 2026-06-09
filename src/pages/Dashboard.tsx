import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clock, Sparkles, TrendingUp, ArrowUpRight, Zap, Calendar, Building2, Brain, FileDown, GitCompare, Flame, Rows3, Rows2 } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/shared/PageHeader";
import { KpiCard } from "@/components/shared/KpiCard";
import { ReconStatusBadge } from "@/components/shared/StatusBadges";
import { entities, reconciliations as mockReconciliations, aiInsights, closeTrend, currentPeriod } from "@/lib/mock/data";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { fmtCurrency, resolveEntityLabel, groupByCurrency, fmtMultiCurrency } from "@/lib/format";
import { useAuth } from "@/app/AuthProvider";
import { useOrgMetadata } from "@/lib/stores/orgMetadata";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRole, roleMeta } from "@/lib/stores/role";
import { useDensity } from "@/lib/stores/density";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { CommandCenterKpis } from "@/components/dashboard/CommandCenterKpis";
import { ClosePredictionCard } from "@/components/dashboard/ClosePredictionCard";
import { LiveActivityStream } from "@/components/dashboard/LiveActivityStream";
import { CfoBoardPanel } from "@/components/dashboard/CfoBoardPanel";
import { AiPulse } from "@/components/ai/AiPulse";
import { ExportBoardPackDialog } from "@/components/export/ExportBoardPackDialog";

import { useDemoMode } from "@/lib/useDemoMode";
import { EmptyState } from "@/components/shared/EmptyState";
import { LayoutDashboard } from "lucide-react";

export default function Dashboard() {
  const isDemo = useDemoMode();
  const liveItems = useReconciliations((s) => s.items);
  const { org: activeOrg } = useAuth();
  const orgExtras = useOrgMetadata((s) => (activeOrg ? s.byOrg[activeOrg.id] : undefined));
  // Demo accounts keep the rich seeded narrative. Real orgs see their own
  // reconciliations; if they haven't created any yet, show a focused empty
  // state so the page isn't blank.
  const allReconciliations = isDemo ? mockReconciliations : liveItems;
  const role = useRole((s) => s.role);
  const meta = roleMeta(role);
  const density = useDensity((s) => s.density);
  const toggleDensity = useDensity((s) => s.toggle);
  const [exportOpen, setExportOpen] = useState(false);

  // Period filter — drives the eyebrow label *and* the data shown below it,
  // so users can flip between past close periods. Default to the org-configured
  // close period (top bar) so the dashboard matches the close period selector.
  const closePeriodLabel = useMemo(() => {
    if (!orgExtras?.closePeriodEnd) return currentPeriod;
    const d = new Date(`${orgExtras.closePeriodEnd}T00:00:00`);
    if (Number.isNaN(d.getTime())) return currentPeriod;
    return d.toLocaleString("en-US", { month: "short", year: "numeric" });
  }, [orgExtras?.closePeriodEnd]);
  const periodOptions = useMemo(() => {
    const set = new Set<string>([closePeriodLabel, currentPeriod, ...allReconciliations.map((r) => r.period).filter(Boolean)]);
    return Array.from(set);
  }, [allReconciliations, closePeriodLabel]);
  const [selectedPeriod, setSelectedPeriod] = useState<string>(closePeriodLabel);
  // Keep dashboard period in sync with org close-period changes from top bar.
  useEffect(() => { setSelectedPeriod(closePeriodLabel); }, [closePeriodLabel]);
  const reconciliations = useMemo(
    () => (isDemo ? allReconciliations : allReconciliations.filter((r) => r.period === selectedPeriod)),
    [allReconciliations, isDemo, selectedPeriod],
  );
  const hasReal = !isDemo && liveItems.length > 0;




  const stats = useMemo(() => {
    const total = reconciliations.length || 1;
    const complete = reconciliations.filter((r) => r.status === "complete").length;
    const exceptions = reconciliations.reduce((a, r) => a + (r.exceptions ?? 0), 0);
    const matched = reconciliations.reduce((a, r) => a + (r.matched ?? 0), 0);
    const totalTx = reconciliations.reduce((a, r) => a + (r.total ?? 0), 0) || 1;
    const blocked = reconciliations.filter((r) => r.status === "blocked").length;
    const breached = reconciliations.filter((r) => (r.hoursToSla ?? 0) < 0).length;
    return {
      total, complete, exceptions, matched, totalTx, blocked, breached,
      pctComplete: Math.round((complete / total) * 100),
      autoMatchRate: ((matched / totalTx) * 100),
      readinessScore: isDemo ? 73 : Math.max(0, Math.min(100, Math.round((complete / total) * 100))),
    };
  }, [reconciliations, isDemo]);

  // entity rollup — use mock entities for demo (rich) or derive from live recons.
  const byEntity = useMemo(() => {
    if (isDemo) {
      return entities.map((e) => {
        const recs = reconciliations.filter((r) => r.entity === e.code);
        const done = recs.filter((r) => r.status === "complete").length;
        const exc = recs.reduce((a, r) => a + (r.exceptions ?? 0), 0);
        const breach = recs.some((r) => (r.hoursToSla ?? 0) < 0);
        return { entity: e, total: recs.length, done, exc, breach, progress: recs.length ? Math.round((done / recs.length) * 100) : 0 };
      });
    }
    // Live: group by the recon's entity field directly, scoped to the
    // selected period so the rollup matches the KPIs above.
    const groups = new Map<string, typeof liveItems>();
    for (const r of reconciliations) {
      const key = r.entity || "—";
      const arr = groups.get(key) ?? [];
      arr.push(r);
      groups.set(key, arr);
    }
    return Array.from(groups.entries()).map(([code, recs]) => {
      const done = recs.filter((r) => r.status === "complete").length;
      const exc = recs.reduce((a, r) => a + (r.exceptions ?? 0), 0);
      const breach = recs.some((r) => (r.hoursToSla ?? 0) < 0);
      const label = resolveEntityLabel(code, activeOrg);
      return {
        entity: { code: label, name: label, region: "—", currency: recs[0]?.currency ?? "—", flag: "🏢", owner: recs[0]?.owner ?? "—" },
        total: recs.length,
        done,
        exc,
        breach,
        progress: recs.length ? Math.round((done / recs.length) * 100) : 0,
      };
    });
  }, [isDemo, liveItems, reconciliations, activeOrg]);

  // Real-data readiness signals for the ReadinessCard (non-demo accounts).
  const readiness = useMemo(() => {
    const totalEntities = byEntity.length;
    const atRisk = byEntity.filter((b) => b.breach || (b.total > 0 && b.progress < 50)).length;
    const closeEnd = orgExtras?.closePeriodEnd;
    const daysLeft = closeEnd
      ? Math.ceil((new Date(closeEnd).getTime() - Date.now()) / 86_400_000)
      : null;
    return { totalEntities, atRisk, daysLeft };
  }, [byEntity, orgExtras?.closePeriodEnd]);

  // Financial impact grouped by currency (no FX conversion).
  const financialBuckets = useMemo(() => {
    if (isDemo) return [{ currency: "USD", total: 2_412_840 }];
    return groupByCurrency(reconciliations, (r) => r.currency, (r) => r.value ?? 0);
  }, [isDemo, reconciliations]);


  // Real orgs with zero reconciliations: keep the page header + a focused
  // inline empty card instead of replacing the whole page or rendering
  // mock-shaped sections with zero data.
  if (!isDemo && liveItems.length === 0) {
    return (
      <div data-density={density} className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 lg:py-5 w-full max-w-[1600px] mx-auto">
        <PageHeader
          eyebrow={`${meta.label} · Financial Close Command Center · ${selectedPeriod}`}
          title="Financial Close — Command Center"
          description="Real-time operational intelligence across reconciliations, exceptions, exposure, and SLA risk for the period in close."
        />
        <div className="mt-4 rounded-xl border border-border bg-surface-1 shadow-card">
          <EmptyState
            icon={<LayoutDashboard className="size-6" />}
            title="No reconciliations yet"
            description="Create a reconciliation and upload bank or ledger files to start. Once you run a match, KPIs, trends and alerts will appear here."
            action={{ label: "Open Reconciliation Manager", to: "/reconciliations/manage" }}
          />
        </div>
      </div>
    );
  }

  return (
    <div data-density={density} className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 lg:py-5 w-full max-w-[1600px] mx-auto">
      <PageHeader
        eyebrow={`${meta.label} · Financial Close Command Center · ${selectedPeriod}`}
        title="Financial Close — Command Center"
        description="Real-time operational intelligence across reconciliations, exceptions, exposure, and SLA risk for the period in close."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={toggleDensity}
              title={`Switch to ${density === "comfortable" ? "compact" : "comfortable"} density`}
              aria-pressed={density === "compact"}
            >
              {density === "comfortable" ? <Rows2 className="size-3.5" /> : <Rows3 className="size-3.5" />}
              <span className="hidden sm:inline">{density === "comfortable" ? "Compact" : "Comfortable"}</span>
            </Button>
            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
              <SelectTrigger className="h-9 w-[180px] gap-2">
                <Calendar className="size-3.5" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periodOptions.map((p) => (
                  <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setExportOpen(true)}>
              <FileDown className="size-3.5" /> Export Board Pack
            </Button>
            <Button size="sm" className="gap-2 gradient-ai text-white border-0 hover:opacity-90"><Sparkles className="size-3.5" />Run AI close brief</Button>
          </>
        }
      />

      {/* Intelligence quick links */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3 density-gap density-mb">
        <Link to="/whats-changed" className="group rounded-xl border border-ai/30 bg-gradient-to-br from-ai/5 to-primary/5 p-4 flex items-center gap-3 hover:border-ai/60 transition">
          <div className="size-10 rounded-lg gradient-ai grid place-items-center text-white"><GitCompare className="size-5" /></div>
          <div className="flex-1">
            <div className="text-sm font-semibold flex items-center gap-2">What changed this week? <ArrowUpRight className="size-3.5 opacity-0 group-hover:opacity-100 transition" /></div>
            <div className="text-xs text-muted-foreground">AI-narrated period-over-period delta across exceptions, exposure & recon health</div>
          </div>
        </Link>
        <Link to="/risk-heatmap" className="group rounded-xl border border-warning/30 bg-gradient-to-br from-warning/5 to-danger/5 p-4 flex items-center gap-3 hover:border-warning/60 transition">
          <div className="size-10 rounded-lg bg-gradient-to-br from-warning to-danger grid place-items-center text-white"><Flame className="size-5" /></div>
          <div className="flex-1">
            <div className="text-sm font-semibold flex items-center gap-2">Predictive risk heatmap <ArrowUpRight className="size-3.5 opacity-0 group-hover:opacity-100 transition" /></div>
            <div className="text-xs text-muted-foreground">Composite exposure index per entity × period, with WMA forecast for next period</div>
          </div>
        </Link>
      </div>

      <ExportBoardPackDialog open={exportOpen} onOpenChange={setExportOpen} />

      {/* Command Center KPI strip — demo narrative only */}
      {isDemo && (
        <div className="mb-4">
          <CommandCenterKpis />
        </div>
      )}

      {/* CFO board panel — demo narrative only */}
      {isDemo && (
        <div className="mb-3 density-mb">
          <CfoBoardPanel />
        </div>
      )}

      {/* Hero: readiness + KPIs */}
      <div className="grid grid-cols-12 gap-3 mb-3 density-gap density-mb">
        <ReadinessCard
          score={stats.readinessScore}
          pctComplete={stats.pctComplete}
          isDemo={isDemo}
          daysLeft={readiness.daysLeft}
          atRiskEntities={readiness.atRisk}
          totalEntities={readiness.totalEntities}
        />
        <div className="col-span-12 lg:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label="Auto-match rate" value={`${stats.autoMatchRate.toFixed(1)}%`} icon={Zap} accent="ai"
            delta={isDemo ? { dir: "up", value: "+4.1pp", tone: "good" } : undefined}
            hint={isDemo ? "vs last close" : `${stats.matched} of ${stats.totalTx} matched`} />
          <KpiCard label="Open exceptions" value={String(stats.exceptions)} icon={AlertTriangle}
            delta={isDemo ? { dir: "down", value: "−12", tone: "good" } : undefined}
            hint={isDemo ? "across 6 entities" : `across ${byEntity.length} ${byEntity.length === 1 ? "entity" : "entities"}`}
            accent="warning" />
          <KpiCard label="Financial impact"
            value={fmtMultiCurrency(financialBuckets)}
            icon={TrendingUp}
            delta={isDemo ? { dir: "down", value: "−18%", tone: "good" } : undefined}
            hint={isDemo ? "exception value" : financialBuckets.length > 1 ? `${financialBuckets.length} currencies` : "total recon value"} />

          <KpiCard label="SLA breaches" value={String(stats.breached)} icon={Clock} accent="danger"
            delta={isDemo ? { dir: "up", value: "+1", tone: "bad" } : undefined}
            hint={isDemo ? "needs attention" : stats.breached > 0 ? "needs attention" : "none"} />
        </div>
      </div>

      {/* Trend + AI insights — demo narrative only (mock closeTrend) */}
      {isDemo && (
        <div className="grid grid-cols-12 gap-3 mb-3 density-gap density-mb">
          <div className="col-span-12 lg:col-span-8 rounded-xl border border-border bg-surface-1 shadow-glass p-4 density-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">Close progression</div>
                <div className="font-display text-lg font-semibold mt-0.5">% Reconciliations complete · last 4 closes</div>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-ai" />Actual</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-muted-foreground/40" />Target</span>
              </div>
            </div>
            <div className="h-[220px] density-h-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={closeTrend} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="g-ai" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--accent-ai))" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="hsl(var(--accent-ai))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Area type="monotone" dataKey="target" stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" fill="transparent" strokeWidth={1.5} />
                  <Area type="monotone" dataKey="complete" stroke="hsl(var(--accent-ai))" fill="url(#g-ai)" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-4"><ClosePredictionCard /></div>
        </div>
      )}

      {/* Entity grid + heatmap */}
      <div className="grid grid-cols-12 gap-3 mb-3 density-gap density-mb">
        <div className={cn("col-span-12 rounded-xl border border-border bg-surface-1 shadow-glass", isDemo ? "lg:col-span-7" : "")}>
          <div className="flex items-center justify-between p-4 pb-2 density-pad">
            <div>
              <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">Entity status</div>
              <div className="font-display text-lg font-semibold mt-0.5">{byEntity.length} {byEntity.length === 1 ? "entity" : "entities"} · {selectedPeriod}</div>
            </div>
            <Link to="/reconciliations" className="text-[12px] text-ai hover:underline inline-flex items-center gap-1">View all <ArrowUpRight className="size-3" /></Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-border border-t border-border">
            {byEntity.map((b) => (
              <div key={b.entity.code} className="bg-surface-1 p-4 hover:bg-surface-2 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-base">{b.entity.flag}</span>
                      <span className="font-medium text-sm truncate">{b.entity.name}</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{b.entity.region} · {b.entity.currency} · {b.entity.owner}</div>
                  </div>
                  {b.breach ? (
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-danger/10 text-danger">SLA</span>
                  ) : b.progress === 100 ? (
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-success/10 text-success">Done</span>
                  ) : (
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-info/10 text-info">{b.progress}%</span>
                  )}
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                  <div className={cn("h-full rounded-full", b.breach ? "bg-danger" : b.progress === 100 ? "bg-success" : "gradient-ai")} style={{ width: `${b.progress}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{b.done}/{b.total} recons</span>
                  <span>{b.exc} exceptions</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Risk heatmap — demo narrative only (uses mock entities × recons) */}
        {isDemo && (
          <div className="col-span-12 lg:col-span-5 rounded-xl border border-border bg-surface-1 shadow-glass p-4 density-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">Risk heatmap</div>
                <div className="font-display text-lg font-semibold mt-0.5">Entity × recon-type</div>
              </div>
              <span className="text-[10px] text-muted-foreground">intensity = exception value</span>
            </div>
            <Heatmap />
          </div>
        )}
      </div>

      {/* Live activity + insights — demo narrative only (hardcoded events) */}
      {isDemo && (
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-span-7"><ActivityFeed /></div>
          <div className="col-span-12 lg:col-span-5 min-h-[420px]"><LiveActivityStream /></div>
        </div>
      )}
    </div>
  );
}

function ReadinessCard({
  score, pctComplete, isDemo, daysLeft, atRiskEntities, totalEntities,
}: {
  score: number;
  pctComplete: number;
  isDemo: boolean;
  daysLeft: number | null;
  atRiskEntities: number;
  totalEntities: number;
}) {
  const progressDeg = Math.max(0, Math.min(score, 100)) * 3.6;
  const timeValue = isDemo
    ? "9 days left"
    : daysLeft === null
      ? "—"
      : daysLeft < 0
        ? `${Math.abs(daysLeft)}d overdue`
        : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
  const atRiskValue = isDemo ? "2 of 6" : `${atRiskEntities} of ${totalEntities || 0}`;
  const onTrack = isDemo
    ? true
    : (daysLeft === null || daysLeft >= 7) && atRiskEntities === 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className="col-span-12 lg:col-span-4 relative rounded-xl border border-border bg-surface-1 p-5 shadow-glass overflow-hidden"
    >
      <div className="absolute inset-0 opacity-[0.06] gradient-ai pointer-events-none" />
      <div className="relative">
        <div className="flex items-center justify-between">
          <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">Close readiness</div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-ai/15 text-ai">AI</span>
        </div>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <div
            className="relative mx-auto grid size-[128px] shrink-0 place-items-center rounded-full p-[9px] shadow-[inset_0_0_0_1px_hsl(var(--border)/0.35)] sm:mx-0"
            style={{
              background: `conic-gradient(from -90deg, hsl(var(--accent-ai)) 0deg, hsl(var(--accent-ai-glow)) ${progressDeg}deg, hsl(var(--surface-3)) ${progressDeg}deg 360deg)`,
            }}
            role="img"
            aria-label={`Close readiness score ${score} out of 100`}
          >
            <div className="grid size-full place-items-center rounded-full bg-surface-1 shadow-[inset_0_0_28px_hsl(var(--background)/0.38)]">
              <div className="text-center">
              <div className="font-display text-[34px] font-bold leading-none tabular">{score}</div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">/ 100</div>
              </div>
            </div>
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <Row icon={CheckCircle2} tone="success" label="Reconciliations" value={`${pctComplete}% complete`} />
            <Row icon={Clock} tone="warning" label="Time to close" value={timeValue} />
            <Row icon={AlertTriangle} tone="danger" label="At-risk entities" value={atRiskValue} />
          </div>
        </div>
        <div className="mt-4 text-[12px] text-muted-foreground">
          {isDemo ? (
            <>AI projection: on-time close <span className="text-foreground font-medium">probable</span> · confidence <span className="font-mono text-foreground">68%</span></>
          ) : (
            <>Status: <span className={cn("font-medium", onTrack ? "text-success" : "text-warning")}>{onTrack ? "on-track" : "at-risk"}</span> · {totalEntities} {totalEntities === 1 ? "entity" : "entities"} tracked</>
          )}
        </div>
      </div>
    </motion.div>
  );
}


function Row({ icon: Icon, tone, label, value }: { icon: typeof CheckCircle2; tone: "success" | "warning" | "danger"; label: string; value: string }) {
  const cls = { success: "text-success bg-success/10", warning: "text-warning bg-warning/10", danger: "text-danger bg-danger/10" }[tone];
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn("size-6 rounded-md grid place-items-center", cls)}><Icon className="size-3.5" /></span>
      <div className="flex-1 text-[12px] text-muted-foreground">{label}</div>
      <div className="text-[12px] font-medium tabular">{value}</div>
    </div>
  );
}

function AiInsightsCard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className="col-span-12 lg:col-span-4 rounded-xl border border-border bg-surface-1 shadow-glass p-4 density-card relative overflow-hidden"
    >
      <div className="absolute -right-12 -top-12 size-40 rounded-full bg-ai/10 blur-3xl pointer-events-none" />
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded-md gradient-ai grid place-items-center"><Sparkles className="size-3.5 text-white" /></div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">AI insights</div>
              <div className="font-display text-sm font-semibold">Generated for your role</div>
            </div>
          </div>
        </div>
        <ul className="space-y-2.5">
          {aiInsights.map((i, idx) => (
            <li key={idx} className="text-[13px] leading-snug border-l-2 pl-3 py-1"
              style={{ borderColor: i.tone === "danger" ? "hsl(var(--danger))" : i.tone === "warning" ? "hsl(var(--warning))" : i.tone === "success" ? "hsl(var(--success))" : "hsl(var(--info))" }}>
              <div>{i.text}</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground font-mono">{i.impact}</div>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

function Heatmap() {
  const types: Array<"AR" | "AP" | "Bank" | "Intercompany"> = ["AR", "AP", "Bank", "Intercompany"];
  const matrix = entities.map((e) => ({
    e,
    cells: types.map((t) => {
      const recs = mockReconciliations.filter((r) => r.entity === e.code && r.type === t);
      const exc = recs.reduce((a, r) => a + r.exceptions, 0);
      const val = recs.reduce((a, r) => a + (r.exceptions > 0 ? r.value * 0.02 : 0), 0);
      return { type: t, exc, val };
    }),
  }));
  const max = Math.max(...matrix.flatMap((r) => r.cells.map((c) => c.exc)), 1);

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[120px_repeat(4,1fr)] gap-1.5 text-[10px] text-muted-foreground uppercase tracking-wider">
        <div></div>
        {types.map((t) => <div key={t} className="text-center">{t}</div>)}
      </div>
      {matrix.map((row) => (
        <div key={row.e.code} className="grid grid-cols-[120px_repeat(4,1fr)] gap-1.5 items-center">
          <div className="text-[12px] truncate flex items-center gap-1.5"><span>{row.e.flag}</span>{row.e.code}</div>
          {row.cells.map((c, i) => {
            const intensity = c.exc / max;
            return (
              <div key={i} className="aspect-[2/1] rounded-md border border-border grid place-items-center text-[11px] font-mono tabular relative overflow-hidden"
                style={{
                  background: c.exc === 0 ? "hsl(var(--surface-2))" : `hsl(var(--accent-ai) / ${0.12 + intensity * 0.6})`,
                  color: c.exc === 0 ? "hsl(var(--muted-foreground))" : "hsl(var(--accent-ai-foreground))",
                }}
                title={`${c.exc} exceptions · ${fmtCurrency(c.val, "USD", true)}`}>
                {c.exc || "—"}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function ActivityFeed() {
  const events = [
    { who: "AI Copilot", what: "auto-resolved 18 exceptions in AR – Top 50 customers", when: "12m ago", icon: Sparkles, tone: "ai" as const },
    { who: "S. Reynolds", what: "approved EXC-1043 (duplicate payment hold)", when: "32m ago", icon: CheckCircle2, tone: "success" as const },
    { who: "A. Kulkarni", what: "uploaded intercompany_us_in_nov26.xlsx", when: "1h ago", icon: Building2, tone: "info" as const },
    { who: "System", what: "SLA breach detected — IC US↔India (-4 hrs)", when: "2h ago", icon: AlertTriangle, tone: "danger" as const },
    { who: "AI Copilot", what: "learned reference rule PAY-99* → INV-* (saved 1,840 hrs)", when: "1d ago", icon: Zap, tone: "ai" as const },
  ];
  const tonecls = { ai: "bg-ai/10 text-ai", success: "bg-success/10 text-success", info: "bg-info/10 text-info", danger: "bg-danger/10 text-danger" };
  return (
    <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-4 density-card">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">Activity</div>
          <div className="font-display text-lg font-semibold mt-0.5 flex items-center gap-2"><Activity className="size-4 text-muted-foreground" />Live across the close</div>
        </div>
      </div>
      <ul className="divide-y divide-border">
        {events.map((e, i) => (
          <li key={i} className="py-3 flex items-center gap-3">
            <span className={cn("size-7 rounded-md grid place-items-center shrink-0", tonecls[e.tone])}><e.icon className="size-3.5" /></span>
            <div className="flex-1 text-[13px]"><span className="font-medium">{e.who}</span> <span className="text-muted-foreground">{e.what}</span></div>
            <div className="text-[11px] text-muted-foreground font-mono">{e.when}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
