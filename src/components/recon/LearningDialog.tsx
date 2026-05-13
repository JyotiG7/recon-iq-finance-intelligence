import { useState } from "react";
import { Brain, Sparkles, Trash2, Check, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useLearning, useSuggestedRules } from "@/lib/stores/learning";
import { toast } from "sonner";

export function LearningDialog({ trigger }: { trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const patterns = useLearning((s) => s.patterns);
  const log = useLearning((s) => s.log);
  const appliedRuleIds = useLearning((s) => s.appliedRuleIds);
  const applyRule = useLearning((s) => s.applyRule);
  const clear = useLearning((s) => s.clear);
  const suggested = useSuggestedRules();

  const vendors = Object.values(patterns).sort((a, b) => b.accepted - a.accepted);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm" className="gap-2">
            <Brain className="size-3.5 text-ai" />Learning
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2">
            <Brain className="size-4 text-ai" />Learning layer
          </DialogTitle>
          <DialogDescription>
            Patterns and decisions captured from your reconciliations. The engine uses these to improve future matching accuracy.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          <Stat label="Vendors learned" value={vendors.length} />
          <Stat label="Decisions logged" value={log.length} />
          <Stat label="Suggested rules" value={suggested.length} tone="ai" />
        </div>

        <ScrollArea className="max-h-[55vh] pr-2">
          {/* Suggested rules */}
          <Section title="Suggested rules" icon={Sparkles}>
            {suggested.length === 0 ? (
              <Empty text="No suggestions yet — accept a few matches and rules will appear here." />
            ) : (
              <ul className="space-y-2">
                {suggested.map((r) => {
                  const applied = appliedRuleIds.includes(r.id);
                  return (
                    <li
                      key={r.id}
                      className="rounded-lg border border-border bg-surface-2/40 p-3 flex items-start gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[12px] font-semibold truncate">{r.vendor}</span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-3 border border-border">
                            {r.pattern}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            · {Math.round(r.precision * 100)}% precision · seen {r.occurrences}×
                          </span>
                        </div>
                        <div className="text-[12px] text-foreground/80 mt-1">→ {r.transformation}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">{r.reason}</div>
                      </div>
                      <Button
                        size="sm"
                        variant={applied ? "secondary" : "default"}
                        className="gap-1.5 h-8 shrink-0"
                        disabled={applied}
                        onClick={() => {
                          applyRule(r.id);
                          toast.success(`Rule applied · ${r.vendor}`);
                        }}
                      >
                        {applied ? <><Check className="size-3.5" />Applied</> : <>Apply<ChevronRight className="size-3.5" /></>}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          {/* Vendor patterns */}
          <Section title="Vendor patterns" icon={Brain}>
            {vendors.length === 0 ? (
              <Empty text="No vendor patterns learned yet." />
            ) : (
              <ul className="space-y-2">
                {vendors.map((p) => (
                  <li key={p.vendor} className="rounded-lg border border-border bg-surface-2/40 p-3">
                    <div className="flex items-center gap-2">
                      <div className="text-[12px] font-semibold truncate">{p.label}</div>
                      <div className="ml-auto flex items-center gap-2 text-[10px]">
                        <span className="text-success">✓ {p.accepted}</span>
                        <span className="text-danger">✗ {p.rejected}</span>
                      </div>
                    </div>
                    {p.formats.length > 0 && (
                      <div className="mt-2">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Reference formats</div>
                        <div className="flex flex-wrap gap-1">
                          {p.formats.map((f) => (
                            <span key={f} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-3 border border-border">
                              {f}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {p.transformations.length > 0 && (
                      <div className="mt-2">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Transformations</div>
                        <ul className="space-y-0.5">
                          {p.transformations.map((t) => (
                            <li key={t} className="text-[11.5px] text-foreground/80 font-mono">→ {t}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {p.samples.length > 0 && (
                      <div className="mt-2">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Sample normalizations</div>
                        <ul className="space-y-0.5">
                          {p.samples.slice(0, 3).map((s) => (
                            <li key={s.raw} className="text-[11px] font-mono text-muted-foreground">
                              {s.raw} <span className="text-ai">→</span> {s.normalized}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </ScrollArea>

        <div className="flex items-center justify-between pt-2 border-t border-border">
          <div className="text-[11px] text-muted-foreground">
            Learning compounds over time — every accept/reject sharpens future matches.
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-danger hover:text-danger"
            onClick={() => {
              clear();
              toast("Learning data cleared");
            }}
          >
            <Trash2 className="size-3.5" />Reset
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "ai" }) {
  return (
    <div
      className={cn(
        "rounded-lg border p-3",
        tone === "ai" ? "border-ai/30 bg-ai/5 text-ai" : "border-border bg-surface-2/40",
      )}
    >
      <div className="text-[10px] uppercase tracking-wider opacity-80">{label}</div>
      <div className="font-display text-2xl font-bold tabular leading-tight">{value}</div>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4 first:mt-0">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="size-3.5 text-ai" />
        <div className="text-[11px] uppercase tracking-wider font-medium text-muted-foreground">{title}</div>
      </div>
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border p-4 text-[12px] text-muted-foreground text-center">
      {text}
    </div>
  );
}
