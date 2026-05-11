import { motion } from "framer-motion";
import { Activity, AlertTriangle, Building2, CheckCircle2, FileUp, Sparkles, Zap, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { AiPulse } from "@/components/ai/AiPulse";

type Severity = "info" | "success" | "warning" | "danger" | "ai";

interface FeedEvent {
  id: string;
  ts: number;
  who: string;
  what: string;
  severity: Severity;
  icon: React.ComponentType<{ className?: string }>;
}

const SEED: Omit<FeedEvent, "id" | "ts">[] = [
  { who: "ReconIQ AI", what: "auto-matched 1,284 transactions across AR – Top 50 customers", severity: "ai", icon: Sparkles },
  { who: "S. Reynolds", what: "approved EXC-1043 (duplicate payment hold) · $48,250 released", severity: "success", icon: CheckCircle2 },
  { who: "ReconIQ AI", what: "detected duplicate-payment anomaly cluster on PAY-99* references", severity: "warning", icon: AlertTriangle },
  { who: "A. Kulkarni", what: "uploaded intercompany_us_in_nov26.xlsx (12,418 rows)", severity: "info", icon: FileUp },
  { who: "System", what: "APAC close readiness improved from 76% → 84%", severity: "success", icon: Activity },
  { who: "ReconIQ AI", what: "escalated 2 critical exceptions to controller queue (SLA risk)", severity: "danger", icon: AlertTriangle },
  { who: "L. Janssen", what: "reviewed 18 EMEA AP variances · 14 auto-resolved", severity: "info", icon: ShieldCheck },
  { who: "ReconIQ AI", what: "learned new Oracle invoice normalization pattern (148 successful matches)", severity: "ai", icon: Zap },
  { who: "P. Mehta", what: "viewed Holdings rollup · noted 1 timing variance", severity: "info", icon: Building2 },
];

const TONE: Record<Severity, { dot: string; chip: string; ring: string }> = {
  info: { dot: "bg-info", chip: "text-info bg-info/10", ring: "ring-info/30" },
  success: { dot: "bg-success", chip: "text-success bg-success/10", ring: "ring-success/30" },
  warning: { dot: "bg-warning", chip: "text-warning bg-warning/10", ring: "ring-warning/30" },
  danger: { dot: "bg-danger", chip: "text-danger bg-danger/10", ring: "ring-danger/30" },
  ai: { dot: "gradient-ai", chip: "text-ai bg-ai/10", ring: "ring-ai/30" },
};

function fmtAge(ts: number): string {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function LiveActivityStream() {
  const initial = useMemo<FeedEvent[]>(
    () =>
      SEED.map((e, i) => ({
        ...e,
        id: `seed-${i}`,
        ts: Date.now() - (i + 1) * 1000 * 60 * (3 + Math.random() * 12),
      })),
    [],
  );
  const [events, setEvents] = useState<FeedEvent[]>(initial);
  const [, setTick] = useState(0);

  // Inject a fresh AI event periodically
  useEffect(() => {
    const interval = setInterval(() => {
      const sample = SEED[Math.floor(Math.random() * SEED.length)];
      setEvents((prev) => [{ ...sample, id: `live-${Date.now()}`, ts: Date.now() }, ...prev].slice(0, 14));
    }, 18000);
    const ticker = setInterval(() => setTick((t) => t + 1), 30000);
    return () => { clearInterval(interval); clearInterval(ticker); };
  }, []);

  return (
    <div className="rounded-xl border border-border bg-surface-1 shadow-glass flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
        <AiPulse size={7} />
        <div className="flex-1">
          <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium">Live operational stream</div>
          <div className="font-display text-sm font-semibold mt-0.5">AI activity · live</div>
        </div>
        <span className="text-[10px] font-mono text-muted-foreground">{events.length} events</span>
      </div>
      <ul className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-border">
        {events.map((e) => {
          const tone = TONE[e.severity];
          return (
            <motion.li
              key={e.id}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              className="px-4 py-2.5 flex items-start gap-2.5 hover:bg-surface-2/60 transition-colors"
            >
              <span className={cn("mt-1 size-2 rounded-full shrink-0 ring-2", tone.dot, tone.ring)} />
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] leading-snug">
                  <span className={cn("font-medium", e.severity === "ai" && "text-ai")}>{e.who}</span>{" "}
                  <span className="text-foreground/80">{e.what}</span>
                </div>
                <div className="mt-0.5 text-[10.5px] text-muted-foreground font-mono">{fmtAge(e.ts)}</div>
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
