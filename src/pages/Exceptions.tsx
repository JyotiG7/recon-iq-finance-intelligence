import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Sparkles, Check, X, MessageSquare, Paperclip, Filter, Search, ChevronRight, Clock, Bot, Send, FileText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExceptionStatusBadge, PriorityBadge } from "@/components/shared/StatusBadges";
import { useExceptions } from "@/lib/stores/exceptions";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useExceptionRules } from "@/lib/stores/exceptionRules";
import { useRole, can, roleMeta } from "@/lib/stores/role";
import { fmtCurrency } from "@/lib/format";
import { resolveCurrency } from "@/lib/recon/currency";
import { useEngineStats } from "@/lib/stores/engineStats";
import { buildExceptionFromMatch } from "@/lib/recon/buildException";
import { useAuth } from "@/app/AuthProvider";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { ExceptionItem, RootCause } from "@/lib/types";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RootCausePanel } from "@/components/ai/RootCausePanel";
import { ExceptionGraphView } from "@/components/exceptions/ExceptionGraphView";
import { Network, List as ListIcon, X as XIcon } from "lucide-react";
import { useSearchParams, Link } from "react-router-dom";
import { applyClassification, CATEGORY_META, CATEGORY_ORDER, type ExceptionCategory, type EnrichedException } from "@/lib/exceptions/classify";
import { CategoryBadge } from "@/components/exceptions/CategoryBadge";
import { ImpactSplit } from "@/components/exceptions/ImpactSplit";
import { SuppressionRulesDialog } from "@/components/exceptions/SuppressionRulesDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ROOT_CAUSE_LABEL: Record<RootCause, string> = {
  timing: "Timing difference",
  missing_entry: "Missing entry",
  fx_revaluation: "FX revaluation",
  duplicate: "Duplicate payment",
  reference_mismatch: "Reference mismatch",
  amount_variance: "Amount variance",
};

/**
 * Derive a sensible Dr / Cr account pair for the suggested journal entry on an
 * exception. Driven by the AI-classified root cause; counterparty defaults to
 * the resolved entity name so the suggestion reads naturally.
 */
function suggestJournalEntry(rootCause: RootCause, entity: string): { dr: string; cr: string } {
  const counterparty = entity || "Counterparty";
  switch (rootCause) {
    case "fx_revaluation":
      return { dr: "FX Loss", cr: `IC Payable — ${counterparty}` };
    case "amount_variance":
      return { dr: "Variance Suspense", cr: counterparty };
    case "timing":
      return { dr: "Accrual", cr: counterparty };
    case "missing_entry":
      return { dr: "Suspense", cr: counterparty };
    case "duplicate":
      // Reversing a duplicate payment
      return { dr: counterparty, cr: "Cash / Bank Clearing" };
    case "reference_mismatch":
    default:
      return { dr: "Suspense", cr: counterparty };
  }
}

export default function Exceptions() {
  const allItems = useExceptions((s) => s.items);
  const selectedReconId = useReconciliations((s) => s.selectedId);
  const selectedRecon = useReconciliations((s) => s.items.find((r) => r.id === s.selectedId));
  // Scope to the currently selected reconciliation so embedded views
  // (e.g. Workspace) only show exceptions raised by the active recon.
  // When no recon is selected (e.g. global /exceptions route), show all.
  const items = useMemo(
    () => (selectedReconId ? allItems.filter((e) => e.reconId === selectedReconId) : allItems),
    [allItems, selectedReconId],
  );
  const overrides = useExceptions((s) => s.manualCategoryOverrides);
  const setCategoryOverride = useExceptions((s) => s.setCategoryOverride);
  const approveLevel = useExceptions((s) => s.approveLevel);
  const addComment = useExceptions((s) => s.addComment);
  const role = useRole((s) => s.role);
  const meta = roleMeta(role);
  const canApprove = can(role, "approve_exception");
  const { policyTolerance, rules } = useExceptionRules();

  // Re-hydrate exceptions from any persisted rejected matches in the engine
  // results store. Without this, a tab change or hard refresh wipes the live
  // exception list because the exceptions store is in-memory only.
  const upsertException = useExceptions((s) => s.upsertItem);
  const resultsByRecon = useEngineStats((s) => s.resultsByRecon);
  const { org } = useAuth();
  useEffect(() => {
    const existingIds = new Set(allItems.map((e) => e.id));
    Object.entries(resultsByRecon).forEach(([reconId, res]) => {
      const recon = useReconciliations.getState().items.find((r) => r.id === reconId);
      const reconCurrency = resolveCurrency({
        reconDefault: recon?.currency,
        fallback: recon?.currency || "USD",
      });
      for (const m of res.matches) {
        if (m.status !== "rejected") continue;
        const id = `EXC-${m.id}`;
        if (existingIds.has(id)) continue;
        upsertException(
          buildExceptionFromMatch({
            match: m,
            reconCurrency,
            reconItem: recon ?? null,
            org: org ?? null,
            activeReconId: reconId,
            roleLabel: "System",
          }),
        );
      }
    });
    // Only run when persisted results change — not on every items mutation,
    // otherwise we'd churn on every upsert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultsByRecon, org]);

  const [view, setView] = useState<"list" | "graph">("list");
  const [impactView, setImpactView] = useState<"impact" | "non_impact" | "both">("impact");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ExceptionCategory>("all");
  const [q, setQ] = useState("");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const drillEntity = searchParams.get("entity") || "";
  const drillRootCause = searchParams.get("rootCause") || "";
  const drillPriority = searchParams.get("priority") || "";
  const drillPeriod = searchParams.get("period") || "";
  const drillSource = searchParams.get("source") || "";
  const hasDrill = !!(drillEntity || drillRootCause || drillPriority);

  const clearDrill = () => {
    const next = new URLSearchParams(searchParams);
    ["entity", "rootCause", "priority", "period", "source"].forEach((k) => next.delete(k));
    setSearchParams(next, { replace: true });
  };

  const enriched: EnrichedException[] = useMemo(
    () => applyClassification(items, rules, policyTolerance, overrides),
    [items, rules, policyTolerance, overrides],
  );

  const filtered = useMemo(() => enriched
    .filter((e) => impactView === "both" ? true : impactView === "impact" ? e.classification.isImpact : !e.classification.isImpact)
    .filter((e) => categoryFilter === "all" ? true : e.classification.category === categoryFilter)
    .filter((e) => !drillEntity || e.entity === drillEntity)
    .filter((e) => !drillRootCause || e.rootCause === drillRootCause)
    .filter((e) => !drillPriority || e.priority === drillPriority)
    .filter((e) => !q || e.title.toLowerCase().includes(q.toLowerCase()) || e.id.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const score = (e: ExceptionItem) => (e.priority === "critical" ? 4 : e.priority === "high" ? 3 : e.priority === "medium" ? 2 : 1) * 100 + e.ageDays;
      return score(b) - score(a);
    }), [enriched, impactView, categoryFilter, q, drillEntity, drillRootCause, drillPriority]);

  const impactSplitCurrency = resolveCurrency({
    reconDefault: selectedRecon?.currency,
    fallback: filtered[0]?.currency || enriched[0]?.currency || "USD",
  });

  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");
  const active = filtered.find((e) => e.id === activeId) ?? filtered[0];

  const categoryCounts = useMemo(() => {
    const m: Record<string, number> = { all: enriched.length };
    for (const c of CATEGORY_ORDER) m[c] = enriched.filter((e) => e.classification.category === c).length;
    return m;
  }, [enriched]);

  const [draft, setDraft] = useState("");
  const submitComment = () => {
    if (!draft.trim() || !active) return;
    addComment(active.id, { id: `c-${Date.now()}`, author: meta.label, role, at: "just now", text: draft.trim() });
    setDraft("");
    toast.success("Comment added");
  };

  return (
    <div className="px-6 py-6 max-w-[1700px] mx-auto">
      <PageHeader
        eyebrow={`${filtered.length} exceptions · AI prioritized`}
        title="Exception Workspace"
        description="Investigate, resolve, and approve exceptions with AI-suggested actions."
        actions={
          <>
            <div className="inline-flex rounded-md border border-border bg-surface-1 p-0.5">
              <button onClick={() => setView("list")}
                className={cn("px-2.5 py-1 text-[11px] rounded font-medium uppercase tracking-wider inline-flex items-center gap-1",
                  view === "list" ? "bg-ai/15 text-ai" : "text-muted-foreground hover:text-foreground")}>
                <ListIcon className="size-3" />List
              </button>
              <button onClick={() => setView("graph")}
                className={cn("px-2.5 py-1 text-[11px] rounded font-medium uppercase tracking-wider inline-flex items-center gap-1",
                  view === "graph" ? "bg-ai/15 text-ai" : "text-muted-foreground hover:text-foreground")}>
                <Network className="size-3" />Graph
              </button>
            </div>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setRulesOpen(true)}>
              <ShieldCheck className="size-3.5" />Suppression rules
            </Button>
            <Button size="sm" className="gap-2 gradient-ai text-white border-0 hover:opacity-90"><Sparkles className="size-3.5" />Auto-resolve eligible</Button>
          </>
        }
      />

      {hasDrill && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-ai/30 bg-ai/5 px-3 py-2 text-xs">
          <span className="font-semibold text-ai uppercase tracking-wider text-[10px]">
            {drillSource === "heatmap" ? "Drilled from Risk Heatmap" : "Filtered view"}
          </span>
          {drillEntity && <Chip label="Entity" value={drillEntity} />}
          {drillRootCause && <Chip label="Root cause" value={drillRootCause.replace(/_/g, " ")} />}
          {drillPriority && <Chip label="Priority" value={drillPriority} />}
          {drillPeriod && <Chip label="Period" value={drillPeriod} />}
          <span className="ml-auto text-muted-foreground">{filtered.length} match{filtered.length === 1 ? "" : "es"}</span>
          <button onClick={clearDrill} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-1 px-2 py-1 hover:bg-surface-2">
            <XIcon className="size-3" /> Clear
          </button>
        </div>
      )}
      <ImpactSplit items={enriched} view={impactView} onChangeView={setImpactView} currency={impactSplitCurrency} />

      {view === "graph" ? <ExceptionGraphView currency={impactSplitCurrency} /> : (
      <div className="grid grid-cols-12 gap-4 min-h-[640px]">
        {/* List */}
        <div className="col-span-12 lg:col-span-3 rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden flex flex-col">
          <div className="p-3 border-b border-border space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exceptions…" className="pl-8 h-8" />
            </div>
            <div className="flex flex-wrap gap-1">
              <CatPill label="All" count={categoryCounts.all} active={categoryFilter === "all"} onClick={() => setCategoryFilter("all")} />
              {CATEGORY_ORDER.map((c) => (
                <CatPill
                  key={c}
                  label={CATEGORY_META[c].short}
                  count={categoryCounts[c] ?? 0}
                  active={categoryFilter === c}
                  onClick={() => setCategoryFilter(c)}
                />
              ))}
            </div>
          </div>
          <ul className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-border">
            {filtered.map((e) => (
              <li key={e.id}>
                <button onClick={() => setActiveId(e.id)}
                  className={cn(
                    "w-full text-left p-3 hover:bg-surface-2 transition-colors",
                    active?.id === e.id && "bg-surface-2 border-l-2 border-ai",
                    e.classification.isSuppressed && "opacity-60",
                  )}
                  title={e.classification.isSuppressed ? e.classification.reason : undefined}>
                  <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                    <PriorityBadge priority={e.priority} />
                    <CategoryBadge category={e.classification.category} size="xs" />
                    <span className="text-[10px] font-mono text-muted-foreground">{e.id}</span>
                    <span className="ml-auto text-[10px] text-muted-foreground flex items-center gap-1"><Clock className="size-3" />{e.ageDays}d</span>
                  </div>
                  <div className="text-[13px] font-medium leading-snug line-clamp-2">{e.title}</div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{e.entity}</span>
                    <span className="font-mono tabular">{fmtCurrency(e.impact, e.currency, true)}</span>
                  </div>
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="p-6 text-center text-[12px] text-muted-foreground">
                No exceptions in this view. Try widening the filter or toggle "Non-impact".
              </li>
            )}
          </ul>
        </div>

        {/* Detail */}
        <div className="col-span-12 lg:col-span-6 rounded-xl border border-border bg-surface-1 shadow-glass flex flex-col">
          {!active ? (
            <div className="flex-1 grid place-items-center text-muted-foreground text-sm">No exception selected</div>
          ) : (
            <motion.div key={active.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col h-full">
              <div className="p-5 border-b border-border">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <PriorityBadge priority={active.priority} />
                  <ExceptionStatusBadge status={active.status} />
                  <CategoryBadge category={active.classification.category} />
                  <span className="text-[11px] font-mono text-muted-foreground">{active.id}</span>
                  <span className="text-[11px] text-muted-foreground">· {active.entity}</span>
                  <span className="ml-auto text-[11px] text-muted-foreground flex items-center gap-1"><AlertTriangle className="size-3" />{ROOT_CAUSE_LABEL[active.rootCause]}</span>
                </div>
                <h2 className="font-display text-xl font-semibold leading-tight">{active.title}</h2>
                {active.classification.isSuppressed && (
                  <div className="mt-2 rounded-md border border-success/30 bg-success/5 px-3 py-2 text-[12px] flex items-center gap-2">
                    <ShieldCheck className="size-3.5 text-success" />
                    <span className="text-success">{active.classification.reason}</span>
                    <button
                      onClick={() => setCategoryOverride(active.id, "investigation", { name: meta.label, role })}
                      className="ml-auto text-[11px] underline text-foreground/80 hover:text-foreground"
                    >
                      Re-classify
                    </button>
                  </div>
                )}
                <div className="mt-3 flex items-center gap-2 text-[11px]">
                  <span className="text-muted-foreground uppercase tracking-wider">Category</span>
                  <Select
                    value={overrides[active.id] ?? active.classification.category}
                    onValueChange={(v) => setCategoryOverride(active.id, v as ExceptionCategory, { name: meta.label, role })}
                  >
                    <SelectTrigger className="h-7 w-[180px] text-[12px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CATEGORY_ORDER.map((c) => (
                        <SelectItem key={c} value={c}>{CATEGORY_META[c].label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {overrides[active.id] && (
                    <button
                      onClick={() => setCategoryOverride(active.id, null, { name: meta.label, role })}
                      className="text-[11px] text-muted-foreground hover:text-foreground underline"
                    >
                      Clear override
                    </button>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3 text-[12px]">
                  <Stat label="Financial impact" value={fmtCurrency(active.impact, active.currency)} />
                  <Stat label="Age" value={`${active.ageDays} days`} />
                  <Stat label="Reconciliation" value={active.reconName} />
                </div>
                {active.carriedFrom && (
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    <Clock className="size-3" />
                    Carried from {active.carriedFrom.period}
                  </div>
                )}
              </div>

              <div className="p-5 space-y-5 overflow-y-auto scrollbar-thin">
                {/* AI Root Cause */}
                <RootCausePanel exception={active} />

                {/* AI suggestion */}
                <div className="rounded-lg border border-ai/30 bg-ai/5 p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="size-6 rounded-md gradient-ai grid place-items-center"><Sparkles className="size-3 text-white" /></div>
                    <div className="text-[11px] uppercase tracking-wider font-medium text-ai">AI suggested resolution · {active.aiConfidence}% confidence</div>
                  </div>
                  <div className="text-[13.5px] font-medium">{active.suggestion}</div>
                  <div className="text-[12.5px] text-muted-foreground mt-1.5 leading-relaxed">{active.suggestionDetail}</div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button size="sm" disabled={!canApprove} onClick={() => { approveLevel(active.id, 1, { name: meta.label, role }); toast.success("AI suggestion applied"); }} className="gap-2 gradient-ai text-white border-0 hover:opacity-90 disabled:opacity-50">
                      <Check className="size-3.5" />Apply suggestion
                    </Button>
                    <Button size="sm" variant="outline" className="gap-2"><X className="size-3.5" />Dismiss</Button>
                  </div>
                </div>

                {/* Linked transactions */}
                {active.transactions.length > 0 && (
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Linked transactions</div>
                    <div className="rounded-lg border border-border overflow-hidden">
                      <table className="w-full text-[12px]">
                        <thead className="bg-surface-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                          <tr><th className="text-left px-3 py-1.5">Source</th><th className="text-left px-3 py-1.5">Reference</th><th className="text-left px-3 py-1.5">Party</th><th className="text-right px-3 py-1.5">Amount</th><th className="text-left px-3 py-1.5">Date</th></tr>
                        </thead>
                        <tbody>
                          {active.transactions.map((t) => (
                            <tr key={t.id} className="border-t border-border">
                              <td className="px-3 py-1.5"><span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-3">{t.source}</span></td>
                              <td className="px-3 py-1.5 font-mono">{t.reference}</td>
                              <td className="px-3 py-1.5">{t.party}</td>
                              <td className="px-3 py-1.5 text-right font-mono tabular">{fmtCurrency(t.amount)}</td>
                              <td className="px-3 py-1.5 text-muted-foreground">{t.date}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Approval workflow */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Approval workflow</div>
                  <div className="flex items-center gap-2">
                    {active.approvalChain.map((s, i) => (
                      <div key={i} className="flex items-center gap-2 flex-1">
                        <div className={cn("flex-1 rounded-md border p-2.5",
                          s.status === "approved" && "border-success/30 bg-success/5",
                          s.status === "pending" && "border-ai/30 bg-ai/5",
                          s.status === "waiting" && "border-border bg-surface-2",
                          s.status === "rejected" && "border-danger/30 bg-danger/5")}>
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">L{s.level} · {s.role}</div>
                          <div className="text-[12px] font-medium">{s.user}</div>
                          <div className="text-[10px] mt-0.5">
                            {s.status === "approved" && <span className="text-success">✓ Approved · {s.at}</span>}
                            {s.status === "pending" && <span className="text-ai">⟳ Pending</span>}
                            {s.status === "waiting" && <span className="text-muted-foreground">Waiting</span>}
                            {s.status === "rejected" && <span className="text-danger">✗ Rejected</span>}
                          </div>
                        </div>
                        {i < active.approvalChain.length - 1 && <ChevronRight className="size-4 text-muted-foreground shrink-0" />}
                      </div>
                    ))}
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button size="sm" disabled={!canApprove} onClick={() => { const next = active.approvalChain.find((s) => s.status === "pending"); if (next) approveLevel(active.id, next.level, { name: meta.label, role }); }} className="mt-3 gap-2">
                          <Check className="size-3.5" />Approve next level
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!canApprove && <TooltipContent>Your role can't approve exceptions</TooltipContent>}
                  </Tooltip>
                </div>

                {/* Attachments */}
                {active.attachments.length > 0 && (
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Attachments</div>
                    <div className="flex flex-wrap gap-2">
                      {active.attachments.map((a) => (
                        <div key={a.name} className="flex items-center gap-2 rounded-md border border-border bg-surface-2 px-2.5 py-1.5 text-[12px]">
                          <FileText className="size-3.5 text-muted-foreground" /><span>{a.name}</span><span className="text-[10px] text-muted-foreground">{a.size}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Comments */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5"><MessageSquare className="size-3" />Discussion ({active.comments.length})</div>
                  <ul className="space-y-2.5">
                    {active.comments.map((c) => (
                      <li key={c.id} className="flex gap-2.5">
                        <div className={cn("size-7 shrink-0 rounded-md grid place-items-center text-[10px] font-bold text-white",
                          c.author === "AI Copilot" ? "gradient-ai" : "bg-gradient-to-br from-primary to-accent")}>
                          {c.author === "AI Copilot" ? <Bot className="size-3.5" /> : c.author.split(" ").map(p => p[0]).join("").slice(0, 2)}
                        </div>
                        <div className="flex-1 rounded-md bg-surface-2 p-2.5 text-[12.5px]">
                          <div className="flex items-baseline gap-2">
                            <span className="font-medium">{c.author}</span>
                            <span className="text-[10px] text-muted-foreground">{c.at}</span>
                          </div>
                          <div className="mt-0.5 text-foreground/90">{c.text}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex gap-2">
                    <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a comment…" className="h-9" onKeyDown={(e) => e.key === "Enter" && submitComment()} />
                    <Button size="sm" onClick={submitComment} className="gap-1.5"><Send className="size-3.5" /></Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* AI assistant rail */}
        <div className="col-span-12 lg:col-span-3 rounded-xl border border-border bg-surface-1 shadow-glass p-4 space-y-4 relative overflow-hidden">
          <div className="absolute -top-12 -right-12 size-32 rounded-full bg-ai/15 blur-3xl pointer-events-none" />
          <div className="relative">
            <div className="flex items-center gap-2">
              <div className="size-7 rounded-md gradient-ai grid place-items-center"><Sparkles className="size-3.5 text-white" /></div>
              <div className="font-display font-semibold text-sm">AI Investigator</div>
              <span className="ml-auto text-[10px] text-muted-foreground">beta</span>
            </div>
            {active && (
              <>
                <div className="mt-3 rounded-lg border border-border bg-surface-2 p-3 text-[12.5px] leading-relaxed">
                  <div className="font-medium mb-1">Pattern analysis</div>
                  <div className="text-muted-foreground">Similar exceptions occurred {Math.max(2, active.ageDays)} times in the past 90 days for entity <span className="text-foreground font-mono">{active.entity}</span>. Recommended action matches 3 of 4 historical resolutions.</div>
                </div>
                <div className="mt-2 rounded-lg border border-border bg-surface-2 p-3 text-[12.5px]">
                  <div className="font-medium mb-1">Suggested journal entry</div>
                  {(() => {
                    const entries = suggestJournalEntry(active.rootCause, active.entity);
                    const amount = fmtCurrency(active.impact, active.currency);
                    return (
                      <div className="font-mono text-[11.5px] mt-1">
                        <div>Dr&nbsp;&nbsp;{entries.dr.padEnd(28, " ")}{amount}</div>
                        <div>&nbsp;&nbsp;Cr&nbsp;&nbsp;{entries.cr.padEnd(26, " ")}{amount}</div>
                      </div>
                    );
                  })()}
                </div>
                <div className="mt-2 rounded-lg border border-border bg-surface-2 p-3 text-[12.5px]">
                  <div className="font-medium mb-1">Risk score</div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                      <div className="h-full gradient-ai rounded-full" style={{ width: `${active.aiConfidence}%` }} />
                    </div>
                    <span className="font-mono text-[11px]">{active.aiConfidence}/100</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      )}
      <SuppressionRulesDialog open={rulesOpen} onOpenChange={setRulesOpen} />
    </div>
  );
}

function CatPill({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-2 py-1 text-[10.5px] rounded font-medium uppercase tracking-wider inline-flex items-center gap-1.5",
        active ? "bg-ai/10 text-ai" : "text-muted-foreground hover:bg-surface-2",
      )}
    >
      {label}
      <span className={cn("font-mono tabular text-[10px]", active ? "text-ai" : "text-muted-foreground/70")}>{count}</span>
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-medium tabular truncate">{value}</div>
    </div>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-surface-1 border border-border px-2 py-0.5">
      <span className="text-muted-foreground uppercase tracking-wider text-[9px]">{label}</span>
      <span className="font-medium">{value}</span>
    </span>
  );
}
