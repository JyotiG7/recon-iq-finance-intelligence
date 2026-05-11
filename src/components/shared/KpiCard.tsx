import { motion } from "framer-motion";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiProps {
  label: string;
  value: string;
  hint?: string;
  delta?: { dir: "up" | "down" | "flat"; value: string; tone?: "good" | "bad" | "neutral" };
  icon?: LucideIcon;
  accent?: "default" | "ai" | "success" | "warning" | "danger";
  className?: string;
}

export function KpiCard({ label, value, hint, delta, icon: Icon, accent = "default", className }: KpiProps) {
  const accentStyles: Record<string, string> = {
    default: "",
    ai: "ring-1 ring-ai/30",
    success: "ring-1 ring-success/25",
    warning: "ring-1 ring-warning/25",
    danger: "ring-1 ring-danger/25",
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-surface-1 p-4 shadow-glass",
        accentStyles[accent],
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">{label}</div>
        {Icon && (
          <div className={cn(
            "size-7 rounded-md grid place-items-center",
            accent === "ai" ? "bg-ai/10 text-ai" : "bg-surface-2 text-muted-foreground",
          )}>
            <Icon className="size-3.5" />
          </div>
        )}
      </div>
      <div className="mt-2 font-display text-[28px] leading-none font-bold tabular tracking-tight">{value}</div>
      <div className="mt-2 flex items-center gap-2">
        {delta && (
          <span className={cn(
            "inline-flex items-center gap-0.5 text-[11px] font-mono px-1.5 py-0.5 rounded",
            delta.tone === "good" && "bg-success/10 text-success",
            delta.tone === "bad" && "bg-danger/10 text-danger",
            (!delta.tone || delta.tone === "neutral") && "bg-muted text-muted-foreground",
          )}>
            {delta.dir === "up" ? <TrendingUp className="size-3" /> : delta.dir === "down" ? <TrendingDown className="size-3" /> : null}
            {delta.value}
          </span>
        )}
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
    </motion.div>
  );
}
