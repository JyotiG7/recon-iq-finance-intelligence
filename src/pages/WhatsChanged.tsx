import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, ArrowUp, FileDown, Loader2, Sparkles, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { useExceptions } from "@/lib/stores/exceptions";
import { buildDeltaReport, buildPeriodRange, type PeriodKey, type MetricDelta } from "@/lib/ai/delta";
import { fmtCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { ExportBoardPackDialog } from "@/components/export/ExportBoardPackDialog";

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "wow", label: "Week / Week" },
  { key: "mom", label: "Month / Month" },
  { key: "qoq", label: "Quarter / Quarter" },
];

export default function WhatsChanged() {
  const items = useExceptions((s) => s.items);
  const [period, setPeriod] = useState<PeriodKey>("wow");
  const [narrative, setNarrative] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const range = useMemo(() => buildPeriodRange(period), [period]);
  const report = useMemo(() => buildDeltaReport(items, range), [items, range]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNarrative("");
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke("chat-copilot", {
          body: { mode: "delta_narrative", report },
        });
        if (!cancelled && !error) setNarrative(data?.narrative ?? "");
      } catch { /* noop */ }
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [report]);

  return (
    <div className="px-6 py-6 max-w-[1500px] mx-auto">
      <PageHeader
        eyebrow="Intelligence · Period Delta Engine"
        title="What Changed?"
        description="AI-powered period-over-period diff across reconciliations, exceptions, and KPIs."
        actions={
          <>
            <div className="flex rounded-lg border border-border bg-surface-1 p-0.5">
              {PERIODS.map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPeriod(p.key)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-md transition",
                    period === p.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <Button size="sm" variant="outline" className="gap-2" onClick={() => setExportOpen(true)}>
              <FileDown className="size-3.5" /> Export Board Pack
            </Button>
          </>
        }
      />

      {/* AI narrative */}
      <motion.div
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-ai/30 bg-gradient-to-br from-ai/5 to-primary/5 p-5 mb-5"
      >
        <div className="flex items-center gap-2 mb-2 text-xs uppercase tracking-wider text-ai font-semibold">
          <Sparkles className="size-3.5" /> Executive narrative · {range.label}
        </div>
        <div className="text-[10px] text-muted-foreground mb-3">
          {range.current.label} vs {range.previous.label}
        </div>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Reasoning over period deltas…
          </div>
        ) : (
          <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{narrative || "No narrative yet."}</p>
        )}
      </motion.div>

      {/* Metric grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        {report.metrics.map((m) => <MetricCard key={m.key} m={m} />)}
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Categories */}
        <div className="col-span-12 lg:col-span-7 rounded-2xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><TrendingUp className="size-4 text-ai" /> Root cause shifts</h3>
          <div className="space-y-2">
            {report.categories.map((c) => {
              const max = Math.max(...report.categories.map((x) => Math.max(x.current, x.previous)), 1);
              return (
                <div key={c.name} className="grid grid-cols-12 gap-3 items-center text-xs">
                  <div className="col-span-3 truncate font-medium">{c.name.replace(/_/g, " ")}</div>
                  <div className="col-span-7">
                    <div className="flex h-5 rounded overflow-hidden bg-muted">
                      <div className="bg-muted-foreground/40" style={{ width: `${(c.previous / max) * 100}%` }} />
                      <div className="bg-ai" style={{ width: `${(c.current / max) * 100}%` }} />
                    </div>
                  </div>
                  <div className={cn("col-span-2 text-right font-mono",
                    c.delta > 0 ? "text-[hsl(var(--delta-down))]" : c.delta < 0 ? "text-[hsl(var(--delta-up))]" : "text-muted-foreground"
                  )}>
                    {c.delta >= 0 ? "+" : ""}{c.delta} ({c.pct >= 0 ? "+" : ""}{c.pct.toFixed(0)}%)
                  </div>
                </div>
              );
            })}
            {!report.categories.length && <div className="text-xs text-muted-foreground">No category shifts in this period.</div>}
          </div>
        </div>

        {/* Drivers */}
        <div className="col-span-12 lg:col-span-5 rounded-2xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold mb-3">Top contributing entities</h3>
          <div className="space-y-2">
            {report.drivers.map((d) => (
              <div key={d.key} className="flex items-center justify-between rounded-lg border border-border/60 bg-surface-1 px-3 py-2">
                <div>
                  <div className="text-sm font-medium">{d.label}</div>
                  <div className="text-[10px] text-muted-foreground">{d.category} · impact {fmtCurrency(d.impact, "USD", true)}</div>
                </div>
                <div className={cn("text-xs font-mono",
                  d.delta > 0 ? "text-[hsl(var(--delta-down))]" : d.delta < 0 ? "text-[hsl(var(--delta-up))]" : "text-muted-foreground"
                )}>
                  {d.previous} → {d.current} ({d.delta >= 0 ? "+" : ""}{d.delta})
                </div>
              </div>
            ))}
            {!report.drivers.length && <div className="text-xs text-muted-foreground">No drivers detected.</div>}
          </div>
        </div>

        {/* Timeline ribbon */}
        <div className="col-span-12 rounded-2xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold mb-3">Activity ribbon</h3>
          <div className="grid grid-cols-7 gap-2">
            {report.timeline.map((t, i) => {
              const max = Math.max(...report.timeline.flatMap((x) => [x.current, x.previous]), 1);
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div className="flex items-end gap-1 h-20">
                    <div className="w-3 rounded-t bg-muted-foreground/40" style={{ height: `${(t.previous / max) * 100}%` }} />
                    <div className="w-3 rounded-t bg-ai" style={{ height: `${(t.current / max) * 100}%` }} />
                  </div>
                  <div className="text-[10px] text-muted-foreground">{t.day}</div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-4 mt-3 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-muted-foreground/40" /> Previous</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-ai" /> Current</span>
          </div>
        </div>
      </div>

      <ExportBoardPackDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        deltaReport={report}
        executiveNarrative={narrative}
      />
    </div>
  );
}

function MetricCard({ m }: { m: MetricDelta }) {
  const Icon = m.dir === "up" ? ArrowUp : m.dir === "down" ? ArrowDown : ArrowRight;
  const toneColor = m.tone === "good" ? "text-[hsl(var(--delta-up))]" : m.tone === "bad" ? "text-[hsl(var(--delta-down))]" : "text-muted-foreground";
  const fmt = (v: number) => m.format === "currency" ? fmtCurrency(v, "USD", true) : m.format === "percent" ? `${v.toFixed(1)}%` : Number.isInteger(v) ? String(v) : v.toFixed(1);
  const max = Math.max(...m.spark, 1);
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{m.label}</div>
      <div className="text-xl font-bold mt-1">{fmt(m.current)}</div>
      <div className={cn("flex items-center gap-1 text-xs mt-0.5 font-mono", toneColor)}>
        <Icon className="size-3" /> {m.pct >= 0 ? "+" : ""}{m.pct.toFixed(1)}% <span className="text-muted-foreground/70">vs {fmt(m.previous)}</span>
      </div>
      <div className="flex items-end gap-0.5 h-6 mt-2">
        {m.spark.map((v, i) => (
          <div key={i} className="flex-1 rounded-sm bg-ai/30" style={{ height: `${(v / max) * 100}%`, minHeight: 2 }} />
        ))}
      </div>
    </div>
  );
}
