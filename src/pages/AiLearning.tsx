import { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Brain, TrendingUp, Sparkles, Lightbulb, Loader2, Check, X, Zap, GitBranch, Target, AlertTriangle } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/shared/PageHeader";
import { useExceptions } from "@/lib/stores/exceptions";
import { buildLearningSignals, buildAccuracyTrend, type LearningSignal } from "@/lib/ai/learning";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

const CATEGORY_META: Record<LearningSignal["category"], { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  matching: { label: "Matching", icon: GitBranch, color: "text-ai" },
  categorization: { label: "Categorization", icon: Target, color: "text-info" },
  root_cause: { label: "Root Cause", icon: Brain, color: "text-warning" },
  anomaly: { label: "Anomaly", icon: AlertTriangle, color: "text-danger" },
  normalization: { label: "Normalization", icon: Zap, color: "text-success" },
};

const ACTION_META: Record<LearningSignal["action"], { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  accepted: { label: "Accepted", icon: Check, color: "text-success" },
  rejected: { label: "Rejected", icon: X, color: "text-danger" },
  overridden: { label: "Overridden", icon: GitBranch, color: "text-warning" },
  auto_promoted: { label: "Auto-promoted", icon: Sparkles, color: "text-ai" },
};

export default function AiLearning() {
  const audit = useExceptions((s) => s.audit);
  const signals = useMemo(() => buildLearningSignals(audit), [audit]);
  const trend = useMemo(() => buildAccuracyTrend(signals), [signals]);
  const [filter, setFilter] = useState<"all" | LearningSignal["category"]>("all");
  const [narrative, setNarrative] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const filtered = filter === "all" ? signals : signals.filter((s) => s.category === filter);

  // Group by day
  const byDay = useMemo(() => {
    const map = new Map<string, LearningSignal[]>();
    for (const s of filtered) {
      const key = new Date(s.at).toLocaleDateString("en", { weekday: "long", month: "short", day: "numeric" });
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return Array.from(map.entries()).slice(0, 8);
  }, [filtered]);

  const stats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of signals) counts[s.category] = (counts[s.category] ?? 0) + 1;
    const totalShift = signals.reduce((a, b) => a + b.confidenceShift, 0);
    return {
      totalSignals: signals.length,
      avgShift: signals.length ? totalShift / signals.length : 0,
      thisWeek: signals.filter((s) => Date.now() - +new Date(s.at) < 7 * 86400_000).length,
      categories: counts,
    };
  }, [signals]);

  // Generate AI narrative once on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase.functions.invoke("chat-copilot", {
          body: {
            mode: "learning_narrative",
            period: "Last 14 days",
            accuracyDelta: `+${(trend[trend.length - 1].accuracy - trend[0].accuracy).toFixed(1)}pp`,
            signals: signals.slice(0, 12).map((s) => ({
              category: s.category, action: s.action, description: s.description,
            })),
          },
        });
        if (error) throw error;
        if (!cancelled) setNarrative(data?.narrative ?? null);
      } catch {
        if (!cancelled) setNarrative(`Over the last 14 days, ${stats.totalSignals} learning signals were recorded across matching, categorization, and normalization. Accuracy improved approximately ${(trend[trend.length - 1].accuracy - trend[0].accuracy).toFixed(1)} percentage points, driven primarily by user-confirmed fuzzy matches and the auto-promotion of vendor-name normalization rules. Expect continued reductions in manual review over the coming close cycle.`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="px-6 py-6 max-w-[1500px] mx-auto">
      <PageHeader
        eyebrow="Intelligence · AI Learning Visibility"
        title="AI Learning Timeline"
        description="Auditable record of every signal the ReconIQ AI has learned from your team — what it picked up, how its confidence shifted, and how accuracy is trending."
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <KpiTile icon={Brain} label="Learning signals" value={stats.totalSignals.toLocaleString()} sub={`${stats.thisWeek} this week`} accent="ai" />
        <KpiTile icon={TrendingUp} label="Accuracy trend" value={`+${(trend[trend.length - 1].accuracy - trend[0].accuracy).toFixed(1)}pp`} sub="last 14 days" accent="success" />
        <KpiTile icon={Lightbulb} label="Rules auto-promoted" value={String(signals.filter((s) => s.action === "auto_promoted").length)} sub="from learned patterns" accent="ai" />
        <KpiTile icon={Zap} label="Avg confidence shift" value={`+${stats.avgShift.toFixed(2)}pp`} sub="per signal" accent="info" />
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Trend + narrative */}
        <div className="col-span-12 lg:col-span-8 space-y-4">
          <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">AI accuracy</div>
                <div className="font-display text-lg font-semibold mt-0.5">Last 14 days · daily learning velocity</div>
              </div>
            </div>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="g-learn" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--accent-ai))" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="hsl(var(--accent-ai))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[88, 95]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Area type="monotone" dataKey="accuracy" stroke="hsl(var(--accent-ai))" fill="url(#g-learn)" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-ai/30 bg-ai/5 p-5 relative overflow-hidden">
            <div className="absolute -top-12 -right-12 size-32 rounded-full bg-ai/15 blur-3xl pointer-events-none" />
            <div className="relative">
              <div className="flex items-center gap-2 mb-2">
                <div className="size-7 rounded-md gradient-ai grid place-items-center"><Sparkles className="size-3.5 text-white" /></div>
                <div className="font-display font-semibold text-sm">AI Learning Narrative</div>
              </div>
              {loading ? (
                <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Composing narrative…
                </div>
              ) : (
                <p className="text-[13px] leading-relaxed text-foreground/90">{narrative}</p>
              )}
            </div>
          </div>

          {/* Timeline */}
          <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
            <div className="flex items-center gap-2 p-4 border-b border-border">
              <div className="font-display font-semibold text-sm">Learning Timeline</div>
              <div className="ml-auto flex flex-wrap gap-1">
                {(["all", ...Object.keys(CATEGORY_META)] as const).map((f) => (
                  <button key={f} onClick={() => setFilter(f as any)}
                    className={cn("px-2.5 py-1 text-[10px] rounded font-medium uppercase tracking-wider",
                      filter === f ? "bg-ai/15 text-ai" : "text-muted-foreground hover:bg-surface-2")}>
                    {f === "all" ? "All" : CATEGORY_META[f as LearningSignal["category"]].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="max-h-[640px] overflow-y-auto scrollbar-thin">
              {byDay.map(([day, list], di) => (
                <div key={day} className="border-b border-border last:border-0">
                  <div className="px-4 py-2 bg-surface-2/50 text-[10px] uppercase tracking-wider text-muted-foreground font-medium sticky top-0 backdrop-blur">
                    {day} <span className="text-muted-foreground/60 ml-1">· {list.length} signals</span>
                  </div>
                  <ul className="divide-y divide-border">
                    {list.map((s, i) => {
                      const cat = CATEGORY_META[s.category];
                      const act = ACTION_META[s.action];
                      const CatIcon = cat.icon;
                      const ActIcon = act.icon;
                      return (
                        <motion.li key={s.id}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: di * 0.02 + i * 0.01 }}
                          className="px-4 py-3 hover:bg-surface-2/40 transition-colors flex items-start gap-3">
                          <div className={cn("size-8 rounded-md grid place-items-center bg-surface-2 shrink-0", cat.color)}>
                            <CatIcon className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-medium leading-snug">{s.description}</div>
                            <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground flex-wrap">
                              <span className={cn("inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-2 font-medium", act.color)}>
                                <ActIcon className="size-3" />{act.label}
                              </span>
                              <span>by {s.actor}</span>
                              <span>·</span>
                              <span>{cat.label}</span>
                              <span>·</span>
                              <span className="font-mono">{s.target}</span>
                            </div>
                          </div>
                          <div className={cn("text-[11px] font-mono tabular shrink-0",
                            s.confidenceShift >= 0 ? "text-success" : "text-danger")}>
                            {s.confidenceShift >= 0 ? "+" : ""}{s.confidenceShift.toFixed(2)}pp
                          </div>
                        </motion.li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right rail: category breakdown + top patterns */}
        <div className="col-span-12 lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-5">
            <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">Learning by category</div>
            <div className="font-display text-lg font-semibold mt-0.5 mb-3">Where the AI is improving</div>
            <ul className="space-y-2.5">
              {Object.entries(stats.categories).sort((a, b) => b[1] - a[1]).map(([cat, count]) => {
                const meta = CATEGORY_META[cat as LearningSignal["category"]];
                const Icon = meta.icon;
                const pct = (count / stats.totalSignals) * 100;
                return (
                  <li key={cat}>
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className={cn("size-3.5", meta.color)} />
                      <span className="text-[12.5px] font-medium">{meta.label}</span>
                      <span className="ml-auto text-[11px] font-mono text-muted-foreground">{count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-3 overflow-hidden">
                      <div className="h-full gradient-ai" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-5">
            <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">Top patterns learned</div>
            <div className="font-display text-lg font-semibold mt-0.5 mb-3">High-confidence rules</div>
            <ul className="space-y-3">
              {[
                { rule: "PAY-99* → INV-*", before: 72, after: 96, hits: 14 },
                { rule: "Wayne Ent. ↔ Wayne Enterprises", before: 68, after: 94, hits: 9 },
                { rule: "GLB/* prefix strip", before: 80, after: 99, hits: 22 },
                { rule: "Initech installment A/B suffix", before: 74, after: 92, hits: 6 },
              ].map((r) => (
                <li key={r.rule} className="rounded-lg border border-border bg-surface-2 p-3">
                  <div className="font-mono text-[12px] font-medium">{r.rule}</div>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                    <span className="text-muted-foreground">Confidence</span>
                    <span className="font-mono">{r.before}%</span>
                    <span className="text-muted-foreground">→</span>
                    <span className="font-mono text-success font-semibold">{r.after}%</span>
                    <span className="ml-auto text-muted-foreground">{r.hits} hits</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiTile({ icon: Icon, label, value, sub, accent }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: string; sub: string;
  accent: "ai" | "success" | "info";
}) {
  const colors = { ai: "text-ai", success: "text-success", info: "text-info" }[accent];
  return (
    <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-4">
      <div className="flex items-center gap-2">
        <Icon className={cn("size-4", colors)} />
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{label}</div>
      </div>
      <div className="mt-2 font-display text-2xl font-semibold tabular">{value}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>
    </div>
  );
}
