import { motion } from "framer-motion";
import { TrendingUp, Clock, AlertTriangle, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { AiPulse } from "@/components/ai/AiPulse";
import { ConfidenceBadge } from "@/components/ai/ConfidenceBadge";

export function ClosePredictionCard() {
  // Mock predictive model output
  const risk: "low" | "medium" | "high" = "high";
  const expectedDelay = 2.1;
  const confidence = 78;

  const drivers = [
    { label: "Unresolved FX variances", weight: 0.34, tone: "warning" as const, detail: "EMEA · 4 open · $612K exposure" },
    { label: "Overdue L2 approvals", weight: 0.28, tone: "danger" as const, detail: "3 awaiting controller > 24h" },
    { label: "APAC reconciliation backlog", weight: 0.22, tone: "warning" as const, detail: "REC-2611-010 blocked, SLA −6h" },
    { label: "Intercompany cutoff drift", weight: 0.16, tone: "info" as const, detail: "US ↔ India settlement late" },
  ];

  const tone = risk === "high" ? "from-danger/20 to-warning/10 border-danger/30" :
               risk === "medium" ? "from-warning/15 to-warning/5 border-warning/30" :
               "from-success/15 to-success/5 border-success/30";

  const riskLabel = risk === "high" ? "HIGH" : risk === "medium" ? "MEDIUM" : "LOW";
  const riskCls = risk === "high" ? "text-danger" : risk === "medium" ? "text-warning" : "text-success";

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("relative rounded-xl border bg-gradient-to-br shadow-glass overflow-hidden", tone)}
    >
      <div className="absolute -top-16 -right-16 size-44 rounded-full bg-danger/10 blur-3xl pointer-events-none" />
      <div className="relative p-4 density-card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-danger" />
            <div>
              <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">AI Close Risk Prediction</div>
              <div className="font-display text-sm font-semibold mt-0.5 flex items-center gap-2">
                Predicted close risk <AiPulse size={6} />
              </div>
            </div>
          </div>
          <ConfidenceBadge value={confidence} />
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Risk level</div>
            <div className={cn("font-display text-3xl font-bold tabular leading-none mt-1", riskCls)}>{riskLabel}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Expected delay</div>
            <div className="font-display text-3xl font-bold tabular leading-none mt-1 text-foreground">+{expectedDelay}<span className="text-base font-normal text-muted-foreground"> days</span></div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-1.5">
            <TrendingUp className="size-3" /> Primary drivers
          </div>
          {drivers.map((d, i) => (
            <motion.div
              key={d.label}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06 }}
              className="rounded-md border border-border bg-surface-1/70 px-2.5 py-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium truncate">{d.label}</span>
                <span className="text-[10px] font-mono text-muted-foreground">{Math.round(d.weight * 100)}%</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="flex-1 h-1 rounded-full bg-surface-3 overflow-hidden">
                  <div className={cn("h-full rounded-full",
                    d.tone === "danger" && "bg-danger",
                    d.tone === "warning" && "bg-warning",
                    d.tone === "info" && "bg-info",
                  )} style={{ width: `${d.weight * 100 * 2.5}%` }} />
                </div>
                <span className="text-[10.5px] text-muted-foreground truncate max-w-[60%]">{d.detail}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
