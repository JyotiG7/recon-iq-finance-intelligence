import { motion } from "framer-motion";
import { Clock, ShieldCheck, Sparkles, TrendingDown, TrendingUp, Wand2, Wallet, Timer } from "lucide-react";
import { cn } from "@/lib/utils";

interface Tile {
  label: string;
  value: string;
  delta?: { dir: "up" | "down"; value: string; tone: "good" | "bad" };
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "ai" | "warning" | "success" | "danger";
}

const TILES: Tile[] = [
  { label: "Auto-match rate", value: "93.1%", delta: { dir: "up", value: "+4.1pp", tone: "good" }, hint: "vs last close", icon: Wand2, accent: "ai" },
  { label: "Manual review reduced", value: "71%", delta: { dir: "up", value: "+9pp", tone: "good" }, hint: "1,284 fewer items", icon: TrendingDown, accent: "success" },
  { label: "Hours saved (est.)", value: "1,840h", delta: { dir: "up", value: "+220h", tone: "good" }, hint: "this period", icon: Timer, accent: "ai" },
  { label: "Open exposure", value: "$2.41M", delta: { dir: "down", value: "−18%", tone: "good" }, hint: "across 23 exceptions", icon: Wallet, accent: "warning" },
  { label: "Approval SLA health", value: "82%", delta: { dir: "down", value: "−4pp", tone: "bad" }, hint: "3 breached", icon: ShieldCheck, accent: "warning" },
  { label: "Predicted completion", value: "Dec 7", delta: { dir: "down", value: "+2.1d", tone: "bad" }, hint: "vs target Dec 5", icon: Clock, accent: "danger" },
];

const ACCENT: Record<NonNullable<Tile["accent"]>, string> = {
  ai: "text-ai bg-ai/10",
  warning: "text-warning bg-warning/10",
  success: "text-success bg-success/10",
  danger: "text-danger bg-danger/10",
};

export function CommandCenterKpis() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {TILES.map((t, i) => (
        <motion.div
          key={t.label}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.04 }}
          className="relative rounded-xl border border-border bg-surface-1 shadow-glass p-3.5 overflow-hidden group hover:border-ai/30 transition-colors"
        >
          {t.accent === "ai" && (
            <div className="absolute -right-8 -top-8 size-24 rounded-full bg-ai/10 blur-2xl pointer-events-none" />
          )}
          <div className="flex items-start justify-between mb-2">
            <span className={cn("size-7 rounded-md grid place-items-center", ACCENT[t.accent ?? "ai"])}>
              <t.icon className="size-3.5" />
            </span>
            {t.delta && (
              <span className={cn(
                "text-[10px] font-mono inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded",
                t.delta.tone === "good" ? "text-success bg-success/10" : "text-danger bg-danger/10",
              )}>
                {t.delta.dir === "up" ? <TrendingUp className="size-2.5" /> : <TrendingDown className="size-2.5" />}
                {t.delta.value}
              </span>
            )}
          </div>
          <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground/90 font-medium">{t.label}</div>
          <div className="font-display text-[22px] font-bold tabular leading-tight mt-0.5">{t.value}</div>
          <div className="text-[10.5px] text-muted-foreground mt-0.5">{t.hint}</div>
        </motion.div>
      ))}
    </div>
  );
}
