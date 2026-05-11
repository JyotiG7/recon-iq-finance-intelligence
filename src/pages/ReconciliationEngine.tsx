import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Play, Filter, Download, Search, ChevronRight, Check, X, ArrowRightLeft, Zap, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { MatchTypeBadge } from "@/components/shared/StatusBadges";
import { ConfidenceBar } from "@/components/shared/ConfidenceBar";
import { sampleMatches, sampleTransactionsA, sampleTransactionsB, reconciliations } from "@/lib/mock/data";
import { fmtCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { toast } from "sonner";
import type { MatchRow } from "@/lib/types";
import { useRole, can } from "@/lib/stores/role";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const STEPS = ["Parsing files", "Normalizing references", "Exact match pass", "AI fuzzy match", "Confidence scoring"];

export default function ReconciliationEngine() {
  const role = useRole((s) => s.role);
  const allowed = can(role, "run_match");
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(-1);
  const [hasResults, setHasResults] = useState(true);
  const [selected, setSelected] = useState<MatchRow | null>(null);
  const [search, setSearch] = useState("");
  const [matches, setMatches] = useState<MatchRow[]>(sampleMatches);

  const summary = useMemo(() => ({
    exact: matches.filter((m) => m.type === "exact").length,
    fuzzy: matches.filter((m) => m.type === "fuzzy").length,
    mm: matches.filter((m) => m.type === "many_to_many" || m.type === "one_to_many" || m.type === "many_to_one").length,
    suggested: matches.filter((m) => m.type === "suggested").length,
    unmatched: 1,
  }), [matches]);

  const runMatch = async () => {
    if (!allowed) { toast.error("Your role can't run matches"); return; }
    setRunning(true);
    setHasResults(false);
    for (let i = 0; i < STEPS.length; i++) {
      setStep(i);
      await new Promise((r) => setTimeout(r, 650));
    }
    setRunning(false);
    setHasResults(true);
    setStep(-1);
    toast.success("AI match complete · 8 matches, 1 unmatched", { description: "Confidence avg 89%" });
  };

  const filtered = matches.filter((m) =>
    !search || m.aSide.some((t) => t.reference.toLowerCase().includes(search.toLowerCase())) || m.bSide.some((t) => t.reference.toLowerCase().includes(search.toLowerCase()))
  );

  const recon = reconciliations[0];

  const accept = (m: MatchRow) => {
    setMatches((arr) => arr.map((x) => x.id === m.id ? { ...x, status: "accepted" } : x));
    toast.success(`Accepted ${m.id}`);
  };
  const reject = (m: MatchRow) => {
    setMatches((arr) => arr.map((x) => x.id === m.id ? { ...x, status: "rejected" } : x));
    toast(`Rejected ${m.id} · sent to exceptions`);
  };

  return (
    <div className="px-6 py-6 max-w-[1600px] mx-auto">
      <PageHeader
        eyebrow={`${recon.id} · ${recon.entity}`}
        title="AI Reconciliation Engine"
        description={`${recon.name} — match transactions across two sources with explainable AI.`}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-2"><Download className="size-3.5" />Export</Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button size="sm" disabled={!allowed || running} onClick={runMatch} className="gap-2 gradient-ai text-white border-0 hover:opacity-90 disabled:opacity-50">
                    {running ? <><Bot className="size-3.5 animate-pulse" />Running…</> : <><Play className="size-3.5" />Run AI auto-match</>}
                  </Button>
                </span>
              </TooltipTrigger>
              {!allowed && <TooltipContent>Read-only role — switch to Analyst, Manager or Controller to run matches.</TooltipContent>}
            </Tooltip>
          </>
        }
      />

      {/* Summary chips */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        <Chip label="Exact" value={summary.exact} tone="success" />
        <Chip label="Fuzzy AI" value={summary.fuzzy} tone="ai" />
        <Chip label="M:M / 1:M / M:1" value={summary.mm} tone="info" />
        <Chip label="Suggested" value={summary.suggested} tone="warning" />
        <Chip label="Unmatched" value={summary.unmatched} tone="danger" />
      </div>

      {/* Run stepper */}
      <AnimatePresence>
        {running && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="mb-4 rounded-xl border border-ai/30 bg-ai/5 p-4 overflow-hidden">
            <div className="flex items-center gap-3 mb-3">
              <div className="size-7 rounded-md gradient-ai grid place-items-center pulse-ring"><Sparkles className="size-3.5 text-white" /></div>
              <div className="text-sm font-medium">AI is reconciling…</div>
              <span className="ml-auto text-[11px] text-muted-foreground font-mono">{step + 1}/{STEPS.length}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
              {STEPS.map((s, i) => (
                <div key={s} className={cn(
                  "rounded-md border p-2.5 text-[12px] flex items-center gap-2 transition-colors",
                  i < step ? "border-success/30 bg-success/5 text-success" :
                  i === step ? "border-ai/40 bg-ai/10 text-ai ai-shimmer" :
                  "border-border bg-surface-2 text-muted-foreground",
                )}>
                  {i < step ? <Check className="size-3.5" /> : i === step ? <Sparkles className="size-3.5 animate-pulse" /> : <span className="size-3.5 rounded-full border border-current opacity-40" />}
                  <span className="truncate">{s}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Source previews */}
      <div className="grid grid-cols-12 gap-4 mb-4">
        <SourcePanel title="Source A — General Ledger" rows={sampleTransactionsA} />
        <div className="col-span-12 md:col-span-1 hidden md:flex items-center justify-center">
          <div className="size-10 rounded-full border border-ai/30 bg-ai/5 grid place-items-center">
            <ArrowRightLeft className="size-4 text-ai" />
          </div>
        </div>
        <SourcePanel title="Source B — Bank statement" rows={sampleTransactionsB} />
      </div>

      {/* Match table */}
      <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <div className="font-display text-base font-semibold">Matches</div>
          <div className="ml-auto flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input placeholder="Search reference…" className="pl-8 h-8 w-56" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button variant="outline" size="sm" className="gap-1.5 h-8"><Filter className="size-3.5" />Filter</Button>
          </div>
        </div>
        {!hasResults ? (
          <div className="p-12 text-center">
            <div className="inline-flex size-12 rounded-full bg-ai/10 text-ai grid place-items-center mb-3"><Zap className="size-5" /></div>
            <div className="font-display text-base font-semibold">Ready to reconcile</div>
            <div className="text-[13px] text-muted-foreground mt-1">Run AI auto-match to identify exact, fuzzy and many-to-many pairings.</div>
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground bg-surface-2/60 border-b border-border">
                  <th className="px-4 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Source A</th>
                  <th className="px-4 py-2.5 font-medium">Source B</th>
                  <th className="px-4 py-2.5 font-medium text-right">Variance</th>
                  <th className="px-4 py-2.5 font-medium">Confidence</th>
                  <th className="px-4 py-2.5 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m, i) => (
                  <motion.tr key={m.id}
                    initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                    className={cn("border-b border-border last:border-0 hover:bg-surface-2/60 transition-colors",
                      m.status === "accepted" && "bg-success/5",
                      m.status === "rejected" && "bg-danger/5 opacity-60")}>
                    <td className="px-4 py-3"><MatchTypeBadge type={m.type} /></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {m.aSide.map((t) => (
                          <span key={t.id} className="font-mono text-[11.5px] px-1.5 py-0.5 rounded bg-surface-2 border border-border">{t.reference}</span>
                        ))}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1 font-mono tabular">{fmtCurrency(m.aSide.reduce((a, t) => a + t.amount, 0))}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {m.bSide.map((t) => (
                          <span key={t.id} className="font-mono text-[11.5px] px-1.5 py-0.5 rounded bg-surface-2 border border-border">
                            {t.reference} {t.normalizedRef !== t.reference && <span className="text-ai">→ {t.normalizedRef}</span>}
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1 font-mono tabular">{fmtCurrency(m.bSide.reduce((a, t) => a + t.amount, 0))}</div>
                    </td>
                    <td className={cn("px-4 py-3 text-right font-mono tabular text-[12px]", m.variance === 0 ? "text-muted-foreground" : "text-warning")}>
                      {m.variance === 0 ? "—" : fmtCurrency(m.variance)}
                    </td>
                    <td className="px-4 py-3"><ConfidenceBar value={m.confidence} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setSelected(m)}>
                          <Sparkles className="size-3 text-ai" />Explain
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-success hover:text-success" disabled={!allowed} onClick={() => accept(m)}>
                          <Check className="size-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-danger hover:text-danger" disabled={!allowed} onClick={() => reject(m)}>
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Explain drawer */}
      <Sheet open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle className="font-display flex items-center gap-2">
                  <Sparkles className="size-4 text-ai" />AI match explanation
                </SheetTitle>
                <SheetDescription>{selected.id} · <MatchTypeBadge type={selected.type} /></SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-5">
                <div className="rounded-lg border border-ai/30 bg-ai/5 p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Confidence</div>
                  <div className="flex items-end gap-2">
                    <div className="font-display text-3xl font-bold tabular text-ai">{selected.confidence}%</div>
                    <div className="text-[12px] text-muted-foreground pb-1">model: <span className="font-mono">recon-fuzzy-v3.2</span></div>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Reasoning</div>
                  <ul className="space-y-1.5">
                    {selected.reasoning.map((r, i) => (
                      <li key={i} className="text-[13px] flex gap-2"><Check className="size-3.5 text-success mt-0.5 shrink-0" />{r}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Feature contributions</div>
                  <div className="space-y-2">
                    {selected.features.map((f, i) => (
                      <div key={i}>
                        <div className="flex items-center justify-between text-[12px]">
                          <span>{f.label}</span>
                          <span className="font-mono text-muted-foreground">{f.value}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-surface-3 mt-1 overflow-hidden">
                          <div className="h-full gradient-ai rounded-full" style={{ width: `${f.weight * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-surface-2 p-3">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Source A</div>
                    {selected.aSide.map((t) => (
                      <div key={t.id} className="mt-1.5 text-[12px]">
                        <div className="font-mono">{t.reference}</div>
                        <div className="font-mono tabular text-foreground/80">{fmtCurrency(t.amount)}</div>
                        <div className="text-muted-foreground">{t.party} · {t.date}</div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg border border-border bg-surface-2 p-3">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Source B</div>
                    {selected.bSide.map((t) => (
                      <div key={t.id} className="mt-1.5 text-[12px]">
                        <div className="font-mono">{t.reference} <span className="text-ai">→ {t.normalizedRef}</span></div>
                        <div className="font-mono tabular text-foreground/80">{fmtCurrency(t.amount)}</div>
                        <div className="text-muted-foreground">{t.party} · {t.date}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <Button className="flex-1 gap-2" disabled={!allowed} onClick={() => { accept(selected); setSelected(null); }}>
                    <Check className="size-3.5" />Accept match
                  </Button>
                  <Button variant="outline" className="flex-1 gap-2" disabled={!allowed} onClick={() => { reject(selected); setSelected(null); }}>
                    Send to exceptions <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Chip({ label, value, tone }: { label: string; value: number; tone: "success" | "ai" | "info" | "warning" | "danger" }) {
  const cls = {
    success: "border-success/30 bg-success/5 text-success",
    ai: "border-ai/30 bg-ai/5 text-ai",
    info: "border-info/30 bg-info/5 text-info",
    warning: "border-warning/30 bg-warning/5 text-warning",
    danger: "border-danger/30 bg-danger/5 text-danger",
  }[tone];
  return (
    <div className={cn("rounded-lg border p-3 flex items-center justify-between", cls)}>
      <div className="text-[11px] uppercase tracking-wider font-medium">{label}</div>
      <div className="font-display text-2xl font-bold tabular">{value}</div>
    </div>
  );
}

function SourcePanel({ title, rows }: { title: string; rows: typeof sampleTransactionsA }) {
  return (
    <div className="col-span-12 md:col-span-5 rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div className="text-[12px] font-semibold">{title}</div>
        <div className="text-[11px] text-muted-foreground font-mono">{rows.length} rows</div>
      </div>
      <div className="max-h-44 overflow-y-auto scrollbar-thin">
        <table className="w-full text-[12px]">
          <tbody>
            {rows.slice(0, 7).map((t) => (
              <tr key={t.id} className="border-b border-border last:border-0">
                <td className="px-3 py-1.5 font-mono">{t.reference}</td>
                <td className="px-3 py-1.5 text-muted-foreground truncate max-w-[140px]">{t.party}</td>
                <td className="px-3 py-1.5 text-right font-mono tabular">{fmtCurrency(t.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
