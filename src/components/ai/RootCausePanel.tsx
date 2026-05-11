import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Loader2, Brain, Lightbulb, AlertOctagon, FileSearch, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useExceptions, type RootCauseAnalysis } from "@/lib/stores/exceptions";
import { ConfidenceBadge } from "@/components/ai/ConfidenceBadge";
import { AiPulse } from "@/components/ai/AiPulse";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { ExceptionItem } from "@/lib/types";
import { supabase } from "@/integrations/supabase/client";

const SEVERITY_TONE: Record<RootCauseAnalysis["severity"], string> = {
  low: "text-info bg-info/10 border-info/20",
  medium: "text-warning bg-warning/10 border-warning/20",
  high: "text-warning bg-warning/15 border-warning/30",
  critical: "text-danger bg-danger/10 border-danger/20",
};

export function RootCausePanel({ exception }: { exception: ExceptionItem }) {
  const cached = useExceptions((s) => s.analyses[exception.id]);
  const setAnalysis = useExceptions((s) => s.setAnalysis);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const investigate = async () => {
    setLoading(true);
    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-copilot`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          mode: "root_cause",
          exception: {
            id: exception.id,
            title: exception.title,
            entity: exception.entity,
            rootCause: exception.rootCause,
            priority: exception.priority,
            status: exception.status,
            impact: exception.impact,
            currency: exception.currency,
            ageDays: exception.ageDays,
            reconName: exception.reconName,
          },
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`AI returned ${res.status}: ${txt.slice(0, 120)}`);
      }
      const data = await res.json();
      setAnalysis(exception.id, { ...data, generatedAt: new Date().toISOString() });
      toast.success("AI investigation complete");
    } catch (e) {
      console.error(e);
      toast.error("Investigation failed", { description: String((e as Error).message ?? e) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-ai/30 bg-gradient-to-br from-ai/[0.06] to-transparent overflow-hidden">
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-ai/20">
        <div className="size-7 rounded-md gradient-ai grid place-items-center shadow-elev shrink-0">
          <Brain className="size-3.5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-ai">AI Root Cause Engine</span>
            {cached && <AiPulse size={6} />}
          </div>
          <div className="text-[10.5px] text-muted-foreground">
            {cached ? `Investigated · ${new Date(cached.generatedAt).toLocaleTimeString()}` : "Generate an investigative analysis grounded in this exception"}
          </div>
        </div>
        {!cached && (
          <Button
            size="sm"
            onClick={investigate}
            disabled={loading}
            className="gap-2 gradient-ai text-white border-0 hover:opacity-90"
          >
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
            {loading ? "Investigating…" : "Investigate"}
          </Button>
        )}
        {cached && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-muted-foreground hover:text-foreground p-1"
            title={expanded ? "Collapse" : "Expand"}
          >
            <ChevronDown className={cn("size-4 transition-transform", !expanded && "-rotate-90")} />
          </button>
        )}
      </div>

      {loading && !cached && (
        <div className="p-5 space-y-3">
          <div className="h-3 w-3/4 ai-shimmer rounded" />
          <div className="h-3 w-full ai-shimmer rounded" />
          <div className="h-3 w-5/6 ai-shimmer rounded" />
          <div className="text-[11px] text-muted-foreground flex items-center gap-2 pt-2">
            <AiPulse size={6} />
            <span className="ai-shimmer-text">Reasoning across linked transactions, history, and approval state…</span>
          </div>
        </div>
      )}

      <AnimatePresence initial={false}>
        {cached && expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="p-4 space-y-4">
              {/* Root cause + confidence */}
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Likely root cause</div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={cn("text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border", SEVERITY_TONE[cached.severity])}>
                      {cached.severity}
                    </span>
                    <ConfidenceBadge value={cached.confidence} />
                  </div>
                </div>
                <div className="text-[14px] font-medium leading-snug">{cached.rootCause}</div>
                <p className="mt-1.5 text-[12.5px] text-muted-foreground leading-relaxed">{cached.reasoning}</p>
              </div>

              {/* Evidence */}
              {cached.evidence.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2">
                    <FileSearch className="size-3" /> Evidence breakdown
                  </div>
                  <ul className="space-y-1.5">
                    {cached.evidence.map((e, i) => (
                      <motion.li
                        key={i}
                        initial={{ opacity: 0, x: -4 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex gap-2 rounded-md border border-border bg-surface-2/60 px-2.5 py-1.5"
                      >
                        <span className="size-5 grid place-items-center rounded bg-ai/10 text-ai text-[10px] font-mono shrink-0">{i + 1}</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] font-medium">{e.label}</div>
                          <div className="text-[11.5px] text-muted-foreground leading-snug">{e.detail}</div>
                        </div>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Recommended action */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-md border border-success/30 bg-success/5 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-success font-medium mb-1">
                    <Lightbulb className="size-3" /> Recommended action
                  </div>
                  <div className="text-[12.5px] leading-relaxed">{cached.recommendedAction}</div>
                </div>
                <div className="rounded-md border border-warning/30 bg-warning/5 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-warning font-medium mb-1">
                    <AlertOctagon className="size-3" /> Potential financial impact
                  </div>
                  <div className="text-[12.5px] leading-relaxed">{cached.financialImpact}</div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-[10.5px] text-muted-foreground">
                <span>Generated by ReconIQ AI · grounded in exception data</span>
                <button onClick={investigate} className="hover:text-foreground inline-flex items-center gap-1" disabled={loading}>
                  <Sparkles className="size-3" /> Regenerate
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
