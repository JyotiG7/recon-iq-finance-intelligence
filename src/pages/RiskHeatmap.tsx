import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Activity, ArrowDown, ArrowRight, ArrowUp, ExternalLink, Flame, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/shared/PageHeader";
import { useExceptions } from "@/lib/stores/exceptions";
import { buildHeatGrid, type HeatDimension, type HeatCell } from "@/lib/ai/riskHeatmap";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { fmtCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const DIMENSIONS: { key: HeatDimension; label: string }[] = [
  { key: "entity", label: "By Entity" },
  { key: "rootCause", label: "By Root Cause" },
  { key: "category", label: "By Priority" },
];

function buildDrillUrl(dim: HeatDimension, rowKey: string, period: string) {
  const params = new URLSearchParams();
  params.set("source", "heatmap");
  params.set("period", period);
  if (dim === "entity") params.set("entity", rowKey);
  else if (dim === "rootCause") params.set("rootCause", rowKey);
  else if (dim === "category") params.set("priority", rowKey);
  return `/exceptions?${params.toString()}`;
}

const LEVEL_BG: Record<HeatCell["level"], string> = {
  zero: "bg-[hsl(var(--heat-zero))]",
  low: "bg-[hsl(var(--heat-low)/0.7)]",
  mid: "bg-[hsl(var(--heat-mid)/0.85)]",
  high: "bg-[hsl(var(--heat-high)/0.9)]",
  critical: "bg-[hsl(var(--heat-critical))]",
};

export default function RiskHeatmap() {
  const items = useExceptions((s) => s.items);
  const [dim, setDim] = useState<HeatDimension>("entity");
  const grid = useMemo(() => buildHeatGrid(items, dim, 8), [items, dim]);

  const overallRisk = Math.round(grid.rows.reduce((s, r) => s + r.totalRisk, 0) / Math.max(1, grid.rows.length));
  const peakRow = grid.rows.reduce((m, r) => r.totalRisk > m.totalRisk ? r : m, grid.rows[0]);

  return (
    <div className="px-6 py-6 max-w-[1500px] mx-auto">
      <PageHeader
        eyebrow="Intelligence · Predictive Risk"
        title="Risk Heatmap"
        description="Composite risk score per dimension × period, with weighted moving-average forecast for the next period."
        actions={
          <div className="flex rounded-lg border border-border bg-surface-1 p-0.5">
            {DIMENSIONS.map((d) => (
              <button
                key={d.key}
                onClick={() => setDim(d.key)}
                className={cn(
                  "px-3 py-1.5 text-xs font-medium rounded-md transition",
                  dim === d.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {d.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Summary strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <SummaryStat label="Overall risk index" value={`${overallRisk}/100`} icon={Activity} hint="weighted across all rows" />
        <SummaryStat label="Peak exposure" value={peakRow?.label ?? "—"} icon={Flame} hint={`risk ${peakRow?.totalRisk ?? 0}/100`} accent="danger" />
        <SummaryStat label="Forecast next period" value={`${peakRow ? peakRow.forecast : 0}/100`} icon={Sparkles} hint={`trend ${peakRow?.trend ?? "flat"}`} accent="ai" />
      </div>

      {/* Grid */}
      <div className="rounded-2xl border border-border bg-card p-4 overflow-x-auto">
        {grid.rows.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No exceptions yet — the heatmap will populate once your reconciliations raise
            <span className="font-medium text-foreground"> {dim === "entity" ? "entities" : dim === "rootCause" ? "root causes" : "priorities"}</span> to plot.
          </div>
        ) : (
        <table className="min-w-full">
          <thead>
            <tr>
              <th className="text-left text-[10px] uppercase tracking-wider text-muted-foreground font-medium pb-2 pl-2">Dimension</th>
              {grid.cols.map((c) => (
                <th key={c.key} className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium pb-2 px-1">{c.label}</th>
              ))}
              <th className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium pb-2 px-2">Avg</th>
              <th className="text-[10px] uppercase tracking-wider text-ai font-medium pb-2 px-2">Forecast</th>
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((row) => (
              <tr key={row.key} className="border-t border-border/50">
                <td className="py-1.5 pl-2 pr-3 text-xs font-medium whitespace-nowrap">{row.label}</td>
                {row.cells.map((cell) => (
                  <td key={cell.colKey} className="px-0.5 py-0.5">
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          className={cn(
                            "w-full h-9 rounded-md transition hover:ring-2 hover:ring-ring/50",
                            LEVEL_BG[cell.level],
                          )}
                          title={`Risk ${cell.riskScore}/100 · ${cell.count} exceptions`}
                        >
                          <span className="text-[10px] font-mono text-foreground/70">{cell.riskScore || ""}</span>
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-64 text-xs">
                        <div className="font-semibold mb-1">{row.label} · {cell.colLabel}</div>
                        <div className="grid grid-cols-2 gap-y-1">
                          <span className="text-muted-foreground">Risk score</span><span className="font-mono">{cell.riskScore}/100</span>
                          <span className="text-muted-foreground">Exceptions</span><span className="font-mono">{cell.count}</span>
                          <span className="text-muted-foreground">Impact</span><span className="font-mono">{fmtCurrency(cell.impact, "USD", true)}</span>
                          <span className="text-muted-foreground">Severity wt.</span><span className="font-mono">{cell.severityScore}</span>
                          <span className="text-muted-foreground">Age wt.</span><span className="font-mono">{cell.ageScore.toFixed(0)}</span>
                          <span className="text-muted-foreground">Recurrence</span><span className="font-mono">{cell.recurrenceScore}</span>
                        </div>
                        {cell.topCauses.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-border">
                            <div className="text-[10px] uppercase text-muted-foreground mb-1">Top causes</div>
                            <div className="flex flex-wrap gap-1">
                              {cell.topCauses.map((c) => (
                                <span key={c} className="px-1.5 py-0.5 rounded bg-muted text-[10px]">{c.replace(/_/g, " ")}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        <Link
                          to={buildDrillUrl(dim, row.key, cell.colLabel)}
                          className="mt-3 inline-flex items-center justify-center gap-1.5 w-full rounded-md gradient-ai text-white text-[11px] font-medium px-2 py-1.5 hover:opacity-90"
                        >
                          <ExternalLink className="size-3" /> View {cell.count || "matching"} exception{cell.count === 1 ? "" : "s"}
                        </Link>
                      </PopoverContent>
                    </Popover>
                  </td>
                ))}
                <td className="px-2 text-center text-xs font-mono">{row.totalRisk}</td>
                <td className="px-2 text-center text-xs font-mono text-ai flex items-center justify-center gap-1 h-9">
                  {row.trend === "up" && <ArrowUp className="size-3 text-[hsl(var(--delta-down))]" />}
                  {row.trend === "down" && <ArrowDown className="size-3 text-[hsl(var(--delta-up))]" />}
                  {row.trend === "flat" && <ArrowRight className="size-3 text-muted-foreground" />}
                  {row.forecast}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>


      {/* Legend */}
      <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">Intensity:</span>
        {(["zero", "low", "mid", "high", "critical"] as const).map((l) => (
          <span key={l} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-sm", LEVEL_BG[l])} />
            <span className="capitalize">{l}</span>
          </span>
        ))}
        <span className="ml-auto text-[10px]">Forecast = WMA of historical risk + trend boost</span>
      </div>
    </div>
  );
}

function SummaryStat({ label, value, icon: Icon, hint, accent }: { label: string; value: string; icon: any; hint: string; accent?: "ai" | "danger" }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className={cn(
        "rounded-xl border bg-card p-4",
        accent === "ai" && "border-ai/30 bg-gradient-to-br from-ai/5 to-transparent",
        accent === "danger" && "border-danger/30 bg-gradient-to-br from-danger/5 to-transparent",
        !accent && "border-border",
      )}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        <Icon className={cn("size-3.5", accent === "ai" ? "text-ai" : accent === "danger" ? "text-danger" : "text-muted-foreground")} />
        {label}
      </div>
      <div className="text-xl font-bold mt-1">{value}</div>
      <div className="text-[10px] text-muted-foreground mt-0.5">{hint}</div>
    </motion.div>
  );
}
