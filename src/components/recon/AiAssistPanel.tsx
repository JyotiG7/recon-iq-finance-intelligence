import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Check, X, Wand2, GitMerge, ArrowRight, Brain } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useMatchRules } from "@/lib/stores/matchRules";
import { useLearning } from "@/lib/stores/learning";
import { sampleTransactionsA, sampleTransactionsB } from "@/lib/mock/data";
import { generateAssistSuggestions, type AssistSuggestion } from "@/lib/ai/assist";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

const KIND_META: Record<AssistSuggestion["kind"], { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  rule:           { label: "New Rule",       icon: Wand2,     tone: "text-ai" },
  match:          { label: "Match Candidate", icon: GitMerge, tone: "text-primary" },
  transformation: { label: "Transformation",  icon: ArrowRight, tone: "text-warning" },
};

function bandTone(c: number) {
  if (c >= 90) return "bg-success/15 text-success border-success/30";
  if (c >= 75) return "bg-ai/15 text-ai border-ai/30";
  if (c >= 60) return "bg-warning/15 text-warning border-warning/30";
  return "bg-muted text-muted-foreground border-border";
}

export function AiAssistPanel() {
  const rules = useMatchRules((s) => s.rules);
  const addRule = useMatchRules((s) => s.add);
  const patterns = useLearning((s) => s.patterns);
  const log = useLearning((s) => s.log);
  const [rejected, setRejected] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState<Set<string>>(new Set());

  const suggestions = useMemo(
    () =>
      generateAssistSuggestions({
        patterns,
        log,
        rules,
        sourceA: sampleTransactionsA,
        sourceB: sampleTransactionsB,
      }),
    [patterns, log, rules],
  );

  const visible = suggestions.filter((s) => !rejected.has(s.id) && !accepted.has(s.id));

  function accept(s: AssistSuggestion) {
    if (s.apply.kind === "rule") {
      addRule(s.apply.rule);
      toast({ title: "Suggestion accepted", description: `Created rule: ${s.apply.rule.name}` });
    } else if (s.apply.kind === "match") {
      toast({ title: "Match flagged for review", description: "Sent to the matching dashboard." });
    } else {
      addRule({
        name: `Transformation: ${s.apply.logic}`,
        description: `Promoted from repeated transformation pattern.`,
        type: "transformation",
        scope: "global",
        priority: "medium",
        enabled: true,
        conditions: { referenceLogic: s.apply.logic, amountTolerance: 0.5, dateWindowDays: 5 },
        source: "ai_suggested",
      });
      toast({ title: "Transformation promoted to a global rule" });
    }
    setAccepted((s2) => new Set(s2).add(s.id));
  }

  function reject(s: AssistSuggestion) {
    setRejected((s2) => new Set(s2).add(s.id));
    toast({ title: "Suggestion dismissed", description: "AI will not re-surface this in this session." });
  }

  return (
    <Card className="p-4 mt-4 border-ai/20 bg-gradient-to-br from-ai/[0.03] to-transparent">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-md bg-ai/15 flex items-center justify-center">
            <Brain className="size-4 text-ai" />
          </div>
          <div>
            <h2 className="font-semibold text-base flex items-center gap-2">
              AI Assist
              <Badge variant="outline" className="text-[10px] gap-1 border-ai/30 text-ai">
                <Sparkles className="size-2.5" /> Advisory only
              </Badge>
            </h2>
            <p className="text-xs text-muted-foreground">
              Suggestions from historical matches, repeated transformations, and vendor patterns. You stay in control.
            </p>
          </div>
        </div>
        <div className="text-xs text-muted-foreground">
          {visible.length} pending · {accepted.size} accepted · {rejected.size} dismissed
        </div>
      </div>

      <AnimatePresence initial={false}>
        {visible.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-6 text-sm text-muted-foreground border border-dashed rounded-md"
          >
            No new suggestions. AI will surface more after additional reconciliation activity.
          </motion.div>
        )}
        <div className="space-y-2">
          {visible.map((s, i) => {
            const Meta = KIND_META[s.kind];
            return (
              <motion.div
                key={s.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 20, transition: { duration: 0.15 } }}
                transition={{ duration: 0.2, delay: i * 0.03 }}
              >
                <div className="rounded-md border bg-card p-3 flex flex-col md:flex-row md:items-start gap-3">
                  <div className={cn("size-8 rounded-md bg-muted/60 flex items-center justify-center shrink-0", Meta.tone)}>
                    <Meta.icon className="size-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="text-[10px]">{Meta.label}</Badge>
                      <span className={cn("text-[10px] font-bold uppercase px-1.5 rounded border", bandTone(s.confidence))}>
                        AI Suggestion · {s.confidence}%
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm mt-1 truncate">{s.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{s.rationale}</p>
                    <div className="mt-2">
                      <Progress value={s.confidence} className="h-1" />
                    </div>
                    <ul className="mt-2 grid sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
                      {s.evidence.map((e, idx) => (
                        <li key={idx} className="truncate">· {e}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex md:flex-col items-stretch gap-2 shrink-0">
                    <Button size="sm" onClick={() => accept(s)} className="gap-1.5">
                      <Check className="size-3.5" /> Accept
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => reject(s)} className="gap-1.5">
                      <X className="size-3.5" /> Reject
                    </Button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </AnimatePresence>

      <p className="text-[10px] text-muted-foreground mt-3 italic">
        AI Assist proposes — humans approve. No rule, match, or transformation is applied without explicit acceptance.
      </p>
    </Card>
  );
}
