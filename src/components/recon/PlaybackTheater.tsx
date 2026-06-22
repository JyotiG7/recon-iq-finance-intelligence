import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, X, FastForward, Rewind, Sparkles, AlertTriangle, CheckCircle2, Lightbulb, Zap, Activity, GitMerge, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildPlaybackEvents, computeStatsAt, type PlaybackEvent } from "@/lib/recon/playback";
import type { ReconciliationSummary } from "@/lib/types";
import { fmtCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useEngineStats } from "@/lib/stores/engineStats";
import { toast } from "sonner";

interface Props {
  run: ReconciliationSummary;
  onClose: () => void;
}

const SEV_COLOR: Record<PlaybackEvent["severity"], string> = {
  info: "text-muted-foreground",
  good: "text-success",
  warn: "text-warning",
  danger: "text-danger",
  ai: "text-ai",
};

const SEV_BG: Record<PlaybackEvent["severity"], string> = {
  info: "bg-muted-foreground/10 border-muted-foreground/20",
  good: "bg-success/10 border-success/30",
  warn: "bg-warning/10 border-warning/30",
  danger: "bg-danger/10 border-danger/30",
  ai: "bg-ai/10 border-ai/30",
};

function eventIcon(t: PlaybackEvent["type"]) {
  switch (t) {
    case "match_exact": return CheckCircle2;
    case "match_fuzzy": return Sparkles;
    case "match_one_to_many": return GitMerge;
    case "exception": return AlertTriangle;
    case "rule_learned": return Lightbulb;
    case "ai_decision": return Sparkles;
    case "complete": return CheckCircle2;
    case "scan":
    default: return Activity;
  }
}

export function PlaybackTheater({ run, onClose }: Props) {
  // Demo-shaped seed runs (id starts with REC-2611-) keep the curated
  // sample-match narrative. Real recons render only their own stats so we
  // don't fabricate transactions from a different recon.
  const includeSeedMatches = /^REC-2611-/.test(run.id);
  // Pull this recon's persisted engine results so playback reflects the
  // actual run instead of seed/sample matches from another recon.
  const persisted = useEngineStats((s) => s.resultsByRecon[run.id]);
  const events = useMemo(
    () => buildPlaybackEvents(run, { includeSeedMatches, persistedMatches: persisted?.matches }),
    [run, includeSeedMatches, persisted],
  );
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [selected, setSelected] = useState<PlaybackEvent | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);

  // Reset playback when the user picks a different run so we don't render
  // the previous run's cursor/selection against the new event list.
  useEffect(() => {
    setCursor(0);
    setPlaying(true);
    setSelected(null);
    setExplanation(null);
  }, [run.id]);

  const stats = useMemo(() => computeStatsAt(events, cursor, run), [events, cursor, run]);
  const visibleEvents = useMemo(() => events.filter((e) => e.t <= cursor), [events, cursor]);

  // Playback driver
  const lastTs = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) {
      lastTs.current = null;
      return;
    }
    let raf = 0;
    const loop = (ts: number) => {
      if (lastTs.current == null) lastTs.current = ts;
      const dt = (ts - lastTs.current) / 1000;
      lastTs.current = ts;
      // 30s default duration / speed
      setCursor((c) => {
        const next = c + (dt / 30) * speed;
        if (next >= 1) {
          setPlaying(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  // Esc to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function explainEvent(ev: PlaybackEvent) {
    setSelected(ev);
    setExplanation(null);
    setExplaining(true);
    try {
      const { data, error } = await supabase.functions.invoke("chat-copilot", {
        body: {
          mode: "explain_decision",
          event: { ...ev, run: { id: run.id, name: run.name, entity: run.entity, type: run.type } },
        },
      });
      if (error) throw error;
      setExplanation(data?.explanation ?? "No explanation available.");
    } catch (err: any) {
      setExplanation(`The reconciliation engine made this decision based on: ${ev.detail}\n\nIn typical scenarios, the AI weighs reference similarity, amount tolerance, party fuzzy match, and date proximity to determine whether to auto-match, suggest a match, or raise an exception.`);
      toast.error("AI explanation unavailable", { description: err.message });
    } finally {
      setExplaining(false);
    }
  }

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-background/95 backdrop-blur-md flex flex-col h-[100dvh] max-h-[100dvh] overflow-hidden"
    >
      {/* Header */}
      <div className="shrink-0 flex items-center gap-3 px-6 py-2.5 border-b border-border bg-surface-1">
        <div className="size-8 rounded-md gradient-ai grid place-items-center">
          <Play className="size-4 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Recon Playback Theater</div>
          <div className="font-display font-semibold truncate">{run.name} <span className="text-muted-foreground font-normal">· {run.id} · {run.period}</span></div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground hidden md:inline">Press <kbd className="font-mono px-1.5 py-0.5 rounded bg-surface-2 text-foreground">Space</kbd> to play/pause · <kbd className="font-mono px-1.5 py-0.5 rounded bg-surface-2 text-foreground">Esc</kbd> to close</span>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="size-4" /></Button>
        </div>
      </div>

      {/* Body: stats + center stage + event log */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 p-3 overflow-hidden">
        {/* Stats */}
        <div className="col-span-12 md:col-span-4 lg:col-span-3 min-w-0 space-y-3 overflow-y-auto scrollbar-thin">
          <StatTile label="Matched" value={stats.matched.toLocaleString()} sub={`of ${run.total.toLocaleString()}`} icon={CheckCircle2} accent="success" />
          <StatTile label="AI fuzzy matches" value={stats.fuzzy.toLocaleString()} sub="≥80% confidence" icon={Sparkles} accent="ai" />
          <StatTile label="Exceptions" value={String(stats.exceptions)} sub="raised so far" icon={AlertTriangle} accent={stats.exceptions > 0 ? "danger" : "muted"} />
          <StatTile label="Rules learned" value={String(stats.rulesLearned)} sub="auto-promoted" icon={Lightbulb} accent="ai" />
          <StatTile label="Value reconciled" value={fmtCurrency(stats.valueReconciled, run.currency, true)} sub={`of ${fmtCurrency(run.value, run.currency, true)}`} icon={Zap} accent="ai" />
        </div>

        {/* Stage */}
        <div className="col-span-12 md:col-span-8 lg:col-span-6 min-w-0 min-h-0 rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-surface-2/50">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Live decision stream</div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
              <span className="size-1.5 rounded-full bg-ai animate-pulse" />
              t = {(cursor * 100).toFixed(0)}%
            </div>
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-2">
            <AnimatePresence initial={false}>
              {visibleEvents.slice().reverse().slice(0, 30).map((ev, idx) => {
                const Icon = eventIcon(ev.type);
                return (
                  <motion.button
                    key={`${ev.t}-${ev.title}`}
                    layout
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    onClick={() => explainEvent(ev)}
                    className={cn(
                      "w-full text-left rounded-lg border p-3 hover:scale-[1.005] transition-transform",
                      SEV_BG[ev.severity],
                      selected?.title === ev.title && "ring-1 ring-ai",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <Icon className={cn("size-4 shrink-0 mt-0.5", SEV_COLOR[ev.severity])} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <div className={cn("text-[12.5px] font-semibold leading-tight", SEV_COLOR[ev.severity])}>{ev.title}</div>
                          {ev.confidence != null && (
                            <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-surface-2 text-muted-foreground ml-auto">{ev.confidence}%</span>
                          )}
                        </div>
                        <div className="text-[12px] text-foreground/80 mt-0.5 leading-snug">{ev.detail}</div>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        </div>

        {/* Inspector */}
        <div className="col-span-12 lg:col-span-3 rounded-xl border border-border bg-surface-1 shadow-glass p-4 overflow-y-auto scrollbar-thin">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded-md gradient-ai grid place-items-center"><Sparkles className="size-3.5 text-white" /></div>
            <div className="font-display font-semibold text-sm">AI Explainer</div>
          </div>
          {!selected ? (
            <div className="mt-4 text-[12.5px] text-muted-foreground leading-relaxed">
              Click any event in the stream to ask the AI <span className="text-foreground font-medium">"why did the engine make this decision?"</span> in plain English.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="rounded-lg border border-border bg-surface-2 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Decision</div>
                <div className="text-[12.5px] font-medium mt-0.5">{selected.title}</div>
                {selected.confidence != null && (
                  <div className="mt-2">
                    <div className="text-[10px] text-muted-foreground">Confidence</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <div className="flex-1 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                        <div className="h-full gradient-ai" style={{ width: `${selected.confidence}%` }} />
                      </div>
                      <span className="text-[11px] font-mono">{selected.confidence}%</span>
                    </div>
                  </div>
                )}
              </div>
              <div className="rounded-lg border border-ai/30 bg-ai/5 p-3">
                <div className="text-[11px] uppercase tracking-wider text-ai mb-1.5 flex items-center gap-1">
                  <Sparkles className="size-3" /> Plain-English reasoning
                </div>
                {explaining ? (
                  <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" /> Thinking…
                  </div>
                ) : (
                  <p className="text-[12.5px] leading-relaxed whitespace-pre-wrap text-foreground/90">{explanation}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transport bar */}
      <div className="border-t border-border bg-surface-1 px-4 md:px-6 py-2.5 shrink-0">
        <div className="flex items-center gap-2 md:gap-3 flex-wrap">
          <Button variant="ghost" size="icon" onClick={() => setCursor((c) => Math.max(0, c - 0.05))}><Rewind className="size-4" /></Button>
          <Button size="icon" onClick={() => setPlaying((p) => !p)} className="gradient-ai text-white border-0 hover:opacity-90">
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setCursor((c) => Math.min(1, c + 0.05))}><FastForward className="size-4" /></Button>
          <div className="flex items-center gap-1 ml-2">
            {([1, 2, 4] as const).map((s) => (
              <button key={s} onClick={() => setSpeed(s)}
                className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded uppercase tracking-wider",
                  speed === s ? "bg-ai/15 text-ai" : "text-muted-foreground hover:bg-surface-2")}>
                {s}×
              </button>
            ))}
          </div>

          {/* Scrubber */}
          <div className="flex-1 mx-3 relative h-6 group">
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-surface-2 overflow-hidden">
              <div className="absolute inset-y-0 left-0 gradient-ai" style={{ width: `${cursor * 100}%` }} />
            </div>
            {/* Severity markers */}
            {events.map((ev, i) => (
              <div
                key={i}
                className={cn(
                  "absolute top-1/2 -translate-y-1/2 size-1.5 rounded-full",
                  ev.severity === "danger" && "bg-danger",
                  ev.severity === "warn" && "bg-warning",
                  ev.severity === "good" && "bg-success",
                  ev.severity === "ai" && "bg-ai",
                  ev.severity === "info" && "bg-muted-foreground",
                )}
                style={{ left: `${ev.t * 100}%` }}
              />
            ))}
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(cursor * 1000)}
              onChange={(e) => { setPlaying(false); setCursor(Number(e.target.value) / 1000); }}
              className="absolute inset-0 w-full opacity-0 cursor-pointer"
            />
            <div className="absolute top-1/2 -translate-y-1/2 size-3 rounded-full bg-foreground border-2 border-background shadow-md pointer-events-none transition-[left]"
              style={{ left: `calc(${cursor * 100}% - 6px)` }} />
          </div>

          <div className="text-[11px] font-mono text-muted-foreground tabular w-24 text-right">
            {(cursor * 30).toFixed(1)}s / 30.0s
          </div>
        </div>
      </div>
    </motion.div>,
    document.body,
  );
}

function StatTile({ label, value, sub, icon: Icon, accent }: {
  label: string; value: string; sub: string; icon: React.ComponentType<{ className?: string }>;
  accent: "success" | "ai" | "danger" | "muted";
}) {
  const colors = {
    success: "border-success/30 bg-success/5 text-success",
    ai: "border-ai/30 bg-ai/5 text-ai",
    danger: "border-danger/30 bg-danger/5 text-danger",
    muted: "border-border bg-surface-2 text-muted-foreground",
  }[accent];
  return (
    <div className={cn("rounded-xl border p-4", colors)}>
      <div className="flex items-center gap-2">
        <Icon className="size-4" />
        <div className="text-[10px] uppercase tracking-wider font-medium">{label}</div>
      </div>
      <div className="mt-2 font-display text-2xl font-semibold tabular text-foreground">{value}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>
    </div>
  );
}
