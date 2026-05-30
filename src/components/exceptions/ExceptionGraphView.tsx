import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Layers, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useExceptions } from "@/lib/stores/exceptions";
import { buildGraph, type Cluster } from "@/lib/ai/clustering";
import { RelationshipGraph } from "./RelationshipGraph";
import { fmtCurrency } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function ExceptionGraphView({ currency = "USD" }: { currency?: string }) {
  const items = useExceptions((s) => s.items);
  const open = useMemo(() => items.filter((e) => e.status !== "resolved"), [items]);
  const { nodes, edges, clusters } = useMemo(() => buildGraph(open), [open]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeCluster, setActiveCluster] = useState<Cluster | null>(null);
  const [insight, setInsight] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedNode = selectedId ? nodes.find((n) => n.id === selectedId) : null;
  const selectedException = selectedId?.startsWith("EXC-") ? open.find((e) => e.id === selectedId) : null;

  async function summarizeCluster(c: Cluster) {
    setActiveCluster(c);
    setInsight(null);
    setLoading(true);
    try {
      const exceptions = open.filter((e) => c.exceptionIds.includes(e.id));
      const { data, error } = await supabase.functions.invoke("chat-copilot", {
        body: {
          mode: "cluster_summary",
          cluster: {
            label: c.label,
            rootCause: c.rootCause,
            totalImpact: c.totalImpact,
            count: c.exceptionIds.length,
            exceptions: exceptions.map((e) => ({
              id: e.id, title: e.title, entity: e.entity, impact: e.impact, ageDays: e.ageDays, vendor: e.transactions[0]?.party,
            })),
          },
        },
      });
      if (error) throw error;
      setInsight(data?.summary ?? "No insight available.");
    } catch (err: any) {
      toast.error("AI insight failed", { description: err.message });
      setInsight("AI service is currently unavailable. Showing the rule-based summary: this cluster groups " +
        `${c.exceptionIds.length} exceptions in ${c.label}, totaling ~${fmtCurrency(c.totalImpact, currency, true)}. Likely a recurring operational pattern that may benefit from a learned normalization or auto-resolve rule.`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-12 gap-4 min-h-[640px]">
      {/* Clusters rail */}
      <div className="col-span-12 lg:col-span-3 rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden flex flex-col">
        <div className="p-3 border-b border-border flex items-center gap-2">
          <Layers className="size-4 text-ai" />
          <div className="font-display font-semibold text-sm">AI-Detected Clusters</div>
          <span className="ml-auto text-[10px] text-muted-foreground">{clusters.length}</span>
        </div>
        <ul className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-border">
          {clusters.length === 0 && (
            <li className="p-4 text-[12px] text-muted-foreground">No clusters detected. Each open exception is currently isolated.</li>
          )}
          {clusters.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => summarizeCluster(c)}
                className={cn(
                  "w-full text-left p-3 hover:bg-surface-2 transition-colors",
                  activeCluster?.id === c.id && "bg-surface-2 border-l-2 border-ai",
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-[12px] font-medium leading-tight truncate">{c.label}</div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-ai/10 text-ai">{c.exceptionIds.length}</span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  ~{fmtCurrency(c.totalImpact, currency, true)} exposure
                </div>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Graph */}
      <div className="col-span-12 lg:col-span-6 rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden relative">
        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 text-[10px]">
          <Legend swatch="hsl(var(--danger))" label="Critical" />
          <Legend swatch="hsl(var(--warning))" label="High / Root cause" />
          <Legend swatch="hsl(var(--info))" label="Vendor" />
          <Legend swatch="hsl(var(--accent-ai))" label="Cluster" hollow />
          <Legend swatch="hsl(var(--muted-foreground))" label="Entity" />
        </div>
        <RelationshipGraph
          nodes={nodes}
          edges={edges}
          selectedId={selectedId}
          onSelect={setSelectedId}
          highlightCluster={activeCluster?.id ?? null}
        />
      </div>

      {/* Inspector */}
      <div className="col-span-12 lg:col-span-3 rounded-xl border border-border bg-surface-1 shadow-glass p-4 space-y-4 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 size-32 rounded-full bg-ai/15 blur-3xl pointer-events-none" />
        <div className="relative">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded-md gradient-ai grid place-items-center"><Sparkles className="size-3.5 text-white" /></div>
            <div className="font-display font-semibold text-sm">Cluster Insight</div>
          </div>
          <AnimatePresence mode="wait">
            {!activeCluster && !selectedException && (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="mt-4 text-[12.5px] text-muted-foreground leading-relaxed">
                Select a cluster from the left rail to see the AI-generated pattern summary, root cause hypothesis, and bulk-resolution suggestions.
              </motion.div>
            )}
            {activeCluster && (
              <motion.div key={activeCluster.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="mt-4 space-y-3">
                <div className="rounded-lg border border-border bg-surface-2 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Pattern</div>
                  <div className="text-[13px] font-medium mt-0.5">{activeCluster.pattern}</div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <div className="text-muted-foreground">Exceptions</div>
                      <div className="font-mono font-semibold">{activeCluster.exceptionIds.length}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Exposure</div>
                      <div className="font-mono font-semibold">{fmtCurrency(activeCluster.totalImpact, currency, true)}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-ai/30 bg-ai/5 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-ai mb-1.5 flex items-center gap-1">
                    <Sparkles className="size-3" /> AI Analysis
                  </div>
                  {loading ? (
                    <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" /> Analyzing pattern…
                    </div>
                  ) : (
                    <p className="text-[12.5px] leading-relaxed text-foreground/90 whitespace-pre-wrap">{insight}</p>
                  )}
                </div>

                <Button size="sm" className="w-full gap-2 gradient-ai text-white border-0 hover:opacity-90"
                  onClick={() => toast.success(`Bulk action queued for ${activeCluster.exceptionIds.length} exceptions`)}>
                  Bulk-resolve cluster <ArrowRight className="size-3.5" />
                </Button>
              </motion.div>
            )}
            {!activeCluster && selectedException && (
              <motion.div key={selectedException.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="mt-4 space-y-3">
                <div className="rounded-lg border border-border bg-surface-2 p-3">
                  <div className="text-[10px] font-mono text-muted-foreground">{selectedException.id}</div>
                  <div className="text-[13px] font-medium mt-0.5 leading-tight">{selectedException.title}</div>
                  <div className="mt-2 text-[11px] text-muted-foreground">
                    {selectedException.entity} · {fmtCurrency(selectedException.impact, selectedException.currency)} · {selectedException.ageDays}d old
                  </div>
                </div>
                <div className="text-[11.5px] text-muted-foreground">
                  Open the <span className="text-foreground font-medium">List</span> tab to investigate this exception with the AI Root Cause Engine.
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Legend({ swatch, label, hollow }: { swatch: string; label: string; hollow?: boolean }) {
  return (
    <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-1/80 backdrop-blur border border-border">
      <span
        className="size-2 rounded-full"
        style={{ background: hollow ? "transparent" : swatch, border: hollow ? `1px dashed ${swatch}` : undefined }}
      />
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}
