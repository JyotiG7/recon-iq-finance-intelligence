import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Play, Filter, Download, Search, ChevronRight, Check, X, ArrowRightLeft, Zap, Bot, Upload, AlertCircle, CalendarCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { MatchTypeBadge } from "@/components/shared/StatusBadges";
import { ConfidenceBar } from "@/components/shared/ConfidenceBar";
import { sampleMatches, sampleTransactionsA, sampleTransactionsB, reconciliations } from "@/lib/mock/data";
import { fmtCurrency } from "@/lib/format";
import { resolveCurrency } from "@/lib/recon/currency";
import { useOrgMetadata } from "@/lib/stores/orgMetadata";
import { useAuth } from "@/app/AuthProvider";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { toast } from "sonner";
import type { MatchRow, Transaction } from "@/lib/types";
import { useRole, can, roleMeta } from "@/lib/stores/role";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useActiveUploadSlot } from "@/lib/stores/upload";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useNavigate, useSearchParams } from "react-router-dom";
import { runMatch, PHASES } from "@/lib/recon/match";
import { buildExceptionFromMatch as buildExceptionFromMatchPure } from "@/lib/recon/buildException";

import type { Dataset, ParsedTxn } from "@/lib/recon/types";
import { trustFromConfidence } from "@/lib/recon/trust";
import { absSum, withRecalculatedVariance } from "@/lib/recon/matchAmount";
import { MatchFactors } from "@/components/recon/MatchFactors";
import { WhyThisMatch } from "@/components/recon/WhyThisMatch";
import { LearnedBadge } from "@/components/recon/LearnedBadge";
import { LearningDialog } from "@/components/recon/LearningDialog";
import { useMatchingFilters } from "@/lib/stores/matchingFilters";
import { useLearning } from "@/lib/stores/learning";
import { buildInsight } from "@/lib/recon/learning";
import { ApprovalChip } from "@/components/recon/ApprovalChip";
import { ApprovalPanel } from "@/components/recon/ApprovalPanel";
import { useApprovals } from "@/lib/stores/approvals";
import { useExceptions } from "@/lib/stores/exceptions";
import { useEngineStats } from "@/lib/stores/engineStats";
import { useMatchRules } from "@/lib/stores/matchRules";
import { ReconBreakdownChart } from "@/components/recon/ReconBreakdownChart";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { logAuditEvent } from "@/lib/audit";


// Build a fallback dataset from mock fixtures so the engine demos out-of-the-box.
function fixtureDataset(side: "A" | "B"): Dataset {
  const txs = side === "A" ? sampleTransactionsA : sampleTransactionsB;
  const rows: ParsedTxn[] = txs.map((t, i) => ({
    id: t.id, rowIndex: i + 2, reference: t.reference, normalizedRef: t.normalizedRef,
    date: t.date, amount: t.amount, party: t.party, description: t.description,
  }));
  return {
    name: side === "A" ? "Demo · GL ledger" : "Demo · Bank statement",
    side, sourceFile: "demo", headers: [], rawRowCount: rows.length, rows, mapping: [], issues: [],
    stats: { totalRows: rows.length, validRows: rows.length, errors: 0, warnings: 0,
      sumAmount: rows.reduce((s, r) => s + r.amount, 0),
      minDate: rows.reduce((m, r) => !m || r.date < m ? r.date : m, ""),
      maxDate: rows.reduce((m, r) => !m || r.date > m ? r.date : m, ""),
      currencies: ["USD"] },
  };
}

import { useDemoMode } from "@/lib/useDemoMode";
import { EmptyState } from "@/components/shared/EmptyState";
import { useCloudReconHydration } from "@/lib/recon/cloudSync";

export default function ReconciliationEngine() {
  const isDemo = useDemoMode();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const role = useRole((s) => s.role);
  const allowed = can(role, "run_match");

  const urlReconId = searchParams.get("reconId");
  const selectedReconId = useReconciliations((s) => s.selectedId);
  const selectRecon = useReconciliations((s) => s.select);
  const allRecons = useReconciliations((s) => s.items);
  const activeReconId = urlReconId || selectedReconId || null;
  useCloudReconHydration(activeReconId);
  // If we arrived without any active reconciliation, auto-select the first
  // non-complete one so engine runs update its status instead of being orphaned.
  useEffect(() => {
    if (activeReconId) return;
    const first = allRecons.find((r) => r.status !== "complete") ?? allRecons[0];
    if (first) selectRecon(first.id);
  }, [activeReconId, allRecons, selectRecon]);
  const reconItem = useReconciliations((s) => s.items.find((r) => r.id === activeReconId)) ?? null;
  const { sourceA: stagedA, sourceB: stagedB } = useActiveUploadSlot(activeReconId);
  const { org } = useAuth();
  const orgExtras = useOrgMetadata((s) => s.get(org?.id));
  const reconCurrency = resolveCurrency({
    sourceA: stagedA,
    sourceB: stagedB,
    orgDefault: orgExtras.defaultCurrency,
    reconDefault: reconItem?.currency,
    fallback: reconItem?.currency || "USD",
  });

  // Demo users get fixture fallbacks so the engine demos out-of-the-box.
  // Real users must upload their own data — we'll show an inline empty state below.
  const carried = useEngineStats((s) => (activeReconId ? s.carriedByRecon[activeReconId] : undefined));
  const mergeCarried = (ds: Dataset, side: "a" | "b"): Dataset => {
    const extra = (side === "a" ? carried?.a : carried?.b) ?? [];
    if (!extra.length) return ds;
    const existingIds = new Set(ds.rows.map((r) => r.id));
    const merged = [...ds.rows, ...extra.filter((r) => !existingIds.has(r.id))];
    return {
      ...ds,
      rows: merged,
      rawRowCount: merged.length,
      stats: {
        ...ds.stats,
        totalRows: merged.length,
        validRows: merged.length,
        sumAmount: merged.reduce((s, r) => s + r.amount, 0),
      },
    };
  };
  const sourceA = useMemo(() => mergeCarried(stagedA ?? (isDemo ? fixtureDataset("A") : fixtureDataset("A")), "a"), [stagedA, isDemo, carried]);
  const sourceB = useMemo(() => mergeCarried(stagedB ?? (isDemo ? fixtureDataset("B") : fixtureDataset("B")), "b"), [stagedB, isDemo, carried]);
  const usingDemo = isDemo && (!stagedA || !stagedB);
  const showEmptyState = !isDemo && (!stagedA || !stagedB) && !carried;
  const carriedCount = (carried?.a.length ?? 0) + (carried?.b.length ?? 0);
  const carriedFromPeriod = carried?.a[0]?.carriedFrom?.period ?? carried?.b[0]?.carriedFrom?.period;

  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(-1);
  // Hydrate from the per-recon engine results store so navigating away from
  // the Matching Dashboard and back doesn't wipe the prior run.
  const initialStored = activeReconId
    ? useEngineStats.getState().resultsByRecon[activeReconId]
    : undefined;
  const [matches, setMatches] = useState<MatchRow[]>(
    initialStored?.matches ?? (usingDemo ? sampleMatches : []),
  );
  const [unmatched, setUnmatched] = useState<{ a: ParsedTxn[]; b: ParsedTxn[] }>(
    initialStored ? { a: initialStored.unmatchedA, b: initialStored.unmatchedB } : { a: [], b: [] },
  );
  const [hasResults, setHasResults] = useState(initialStored?.hasResults ?? usingDemo);
  const [selected, setSelected] = useState<MatchRow | null>(null);
  const [search, setSearch] = useState("");
  const [showUnmatched, setShowUnmatched] = useState(false);
  const [rolloverOpen, setRolloverOpen] = useState(false);
  const [rollingOver, setRollingOver] = useState(false);


  const reconExceptions = useExceptions((s) => s.items);
  const rolloverBreakdown = useMemo(() => {
    if (!reconItem) return null;
    const open = reconExceptions.filter(
      (e) => e.reconId === reconItem.id && e.status !== "resolved",
    );
    const byCause = new Map<string, { count: number; impact: number }>();
    for (const e of open) {
      const cur = byCause.get(e.rootCause) ?? { count: 0, impact: 0 };
      cur.count += 1;
      cur.impact += e.impact || 0;
      byCause.set(e.rootCause, cur);
    }
    const topCategories = Array.from(byCause.entries())
      .map(([cause, v]) => ({ cause, ...v }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    const exceptionsCount = open.length || reconItem.exceptions || 0;
    const matched = reconItem.matched ?? 0;
    const total = Math.max(reconItem.total ?? 0, matched + exceptionsCount);
    const unmatched = Math.max(0, total - matched);
    const matchedPct = total > 0 ? Math.round((matched / total) * 100) : 0;
    return { matched, unmatched, total, matchedPct, exceptionsCount, topCategories };
  }, [reconItem, reconExceptions]);

  // Hydrate / reset results when the active reconciliation or staged sources
  // change. Re-hydrate from the engine results store so navigating away and
  // back to the Matching Dashboard restores the prior run instead of wiping
  // it.
  useEffect(() => {
    if (usingDemo) {
      setMatches(sampleMatches);
      setUnmatched({ a: [], b: [] });
      setHasResults(true);
      return;
    }
    const stored = activeReconId
      ? useEngineStats.getState().resultsByRecon[activeReconId]
      : undefined;
    if (stored) {
      setMatches(stored.matches);
      setUnmatched({ a: stored.unmatchedA, b: stored.unmatchedB });
      setHasResults(stored.hasResults);
    } else {
      setMatches([]);
      setUnmatched({ a: [], b: [] });
      setHasResults(false);
    }
  }, [usingDemo, activeReconId]);


  const summary = useMemo(() => ({
    exact: matches.filter((m) => m.type === "exact").length,
    fuzzy: matches.filter((m) => m.type === "fuzzy").length,
    mm: matches.filter((m) => m.type === "many_to_many" || m.type === "one_to_many" || m.type === "many_to_one").length,
    suggested: matches.filter((m) => m.type === "suggested").length,
    unmatched: unmatched.a.length + unmatched.b.length,
    // A match is "pending review" while it still has the engine-assigned
    // "review" status (i.e. not yet accepted or rejected by the user).
    pendingReview: matches.filter((m) => m.status === "review").length,
  }), [matches, unmatched]);

  // Push live engine stats to a shared store so the Workspace KPI bar can
  // reflect matched / pending review / exceptions without waiting for them to
  // be persisted to the reconciliation record. Recomputed synchronously on
  // every match/unmatched change so KPIs update *before* a rejection toast
  // ever fires.
  const setEngineStats = useEngineStats((s) => s.set);
  const setStoredResults = useEngineStats((s) => s.setResults);
  // Persist the current match/unmatched output per recon so it survives
  // navigation away from the Matching Dashboard.
  useEffect(() => {
    if (!activeReconId || !hasResults) return;
    setStoredResults(activeReconId, {
      matches,
      unmatchedA: unmatched.a,
      unmatchedB: unmatched.b,
      hasResults,
    });
  }, [activeReconId, matches, unmatched, hasResults, setStoredResults]);

  useEffect(() => {
    if (!activeReconId) return;
    const total = sourceA.rows.length + sourceB.rows.length;
    const matched = matches
      .filter((x) => x.status === "accepted" || x.status === "auto")
      .reduce((s, x) => s + x.aSide.length + x.bSide.length, 0);
    const exceptions =
      matches.filter((x) => x.status === "rejected").length +
      unmatched.a.length + unmatched.b.length;
    setEngineStats(activeReconId, {
      total,
      matched,
      pendingReview: summary.pendingReview,
      exceptions,
      hasResults,
    });
  }, [activeReconId, matches, unmatched, sourceA, sourceB, summary.pendingReview, hasResults, setEngineStats]);

  const runMatchAction = async () => {
    if (!allowed) { toast.error("Your role can't run matches"); return; }
    setRunning(true); setHasResults(false); setMatches([]);
    try {
      const rules = useMatchRules.getState().rules;
      const bumpHits = useMatchRules.getState().bumpHits;
      const result = await runMatch(sourceA, sourceB, {
        onPhase: (i) => setStep(i),
        rules,
        onRuleHits: (hits) => bumpHits(hits),
      });
      setMatches(result.matches);
      setUnmatched({ a: result.unmatchedA, b: result.unmatchedB });
      setHasResults(true);
      // Push run results back to the reconciliation summary so the status
      // moves off "not_started" and the manager/list views reflect progress.
      if (activeReconId) {
        const total = sourceA.rows.length + sourceB.rows.length;
        const matched = result.matches
          .filter((x) => x.status === "accepted" || x.status === "auto")
          .reduce((s, x) => s + x.aSide.length + x.bSide.length, 0);
        const exceptions =
          result.matches.filter((x) => x.status === "rejected").length +
          result.unmatchedA.length +
          result.unmatchedB.length;
        const value =
          Math.abs(sourceA.stats?.sumAmount ?? 0) + Math.abs(sourceB.stats?.sumAmount ?? 0);
        applyRunResult(activeReconId, { matched, total, exceptions, value, status: "in_progress" });
        if (!isDemo) {
          void logAuditEvent("reconciliation.run", activeReconId, {
            reconciliation: reconItem?.name ?? activeReconId,
            total,
            matched,
            exceptions,
            exact: result.stats.exact,
            fuzzy: result.stats.fuzzy,
            many_to_many: result.stats.mm,
            avg_confidence: result.stats.avgConfidence,
          });
        }
      }
      toast.success(`AI match complete · ${result.matches.length} matches`, {
        description: `${result.stats.exact} exact · ${result.stats.fuzzy} fuzzy · ${result.stats.mm} M:M · avg confidence ${result.stats.avgConfidence}%`,
      });
    } catch (e) {
      toast.error("Match failed", { description: String(e) });
    } finally {
      setRunning(false); setStep(-1);
    }
  };

  const recalcFactors = () => {
    if (!hasResults || matches.length === 0) {
      toast("Nothing to recalculate", { description: "Run AI auto-match first." });
      return;
    }
    const next = matches.map((m) => withRecalculatedVariance(m));
    setMatches(next);
    syncToRecon(next);
    // Write straight through to the persisted engine results store so the
    // refreshed variance survives navigation and hard refreshes — without
    // waiting for the post-render persistence effect to fire.
    if (activeReconId) {
      setStoredResults(activeReconId, {
        matches: next,
        unmatchedA: unmatched.a,
        unmatchedB: unmatched.b,
        hasResults: true,
      });
    }
    toast.success("Match factors recalculated", {
      description: `${next.length} row${next.length === 1 ? "" : "s"} refreshed with sign-agnostic variance.`,
    });
  };

  // Auto-run the match engine for rolled-over recons so prior unmatched +
  // carried exceptions are reconciled against any newly uploaded rows without
  // requiring an extra click. Runs once per recon when carry-forward is
  // present and no run has been performed yet.
  const autoRanRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeReconId || autoRanRef.current === activeReconId) return;
    if (!allowed || running || hasResults) return;
    if (carriedCount === 0) return;
    if (sourceA.rows.length === 0 || sourceB.rows.length === 0) return;
    autoRanRef.current = activeReconId;
    void runMatchAction();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeReconId, carriedCount, hasResults, running, allowed, sourceA.rows.length, sourceB.rows.length]);


  const { confidence: confFilter, minAmount, maxAmount, vendor } = useMatchingFilters();
  const filtered = matches.filter((m) => {
    if (search) {
      const s = search.toLowerCase();
      const hit =
        m.aSide.some((t) => t.reference.toLowerCase().includes(s)) ||
        m.bSide.some((t) => t.reference.toLowerCase().includes(s));
      if (!hit) return false;
    }
    if (confFilter !== "all") {
      const tier = m.confidence >= 85 ? "auto" : m.confidence >= 60 ? "review" : "manual";
      if (tier !== confFilter) return false;
    }
    if (minAmount != null || maxAmount != null) {
      // Sign-agnostic so a negative Source A leg doesn't fall outside a
      // positive min/max bound.
      const amt = Math.max(absSum(m.aSide), absSum(m.bSide));
      if (minAmount != null && amt < minAmount) return false;
      if (maxAmount != null && amt > maxAmount) return false;
    }
    if (vendor) {
      const v = vendor.toLowerCase();
      const hit =
        m.aSide.some((t) => t.party.toLowerCase().includes(v)) ||
        m.bSide.some((t) => t.party.toLowerCase().includes(v));
      if (!hit) return false;
    }
    return true;
  });

  const recon = reconItem ?? reconciliations[0];

  const recordLearning = useLearning((s) => s.record);
  const learnPatterns = useLearning((s) => s.patterns);
  const learnLog = useLearning((s) => s.log);

  const applyRunResult = useReconciliations((s) => s.applyRunResult);
  const upsertException = useExceptions((s) => s.upsertItem);
  const removeException = useExceptions((s) => s.removeItem);
  const meta = roleMeta(role);

  const buildExceptionFromMatch = (m: MatchRow): import("@/lib/types").ExceptionItem =>
    buildExceptionFromMatchPure({
      match: m,
      reconCurrency,
      reconItem,
      org,
      activeReconId,
      roleLabel: meta.label,
      role,
    });


  const syncToRecon = (nextMatches: MatchRow[]) => {
    if (!activeReconId) return;
    const total = sourceA.rows.length + sourceB.rows.length;
    const matched = nextMatches
      .filter((x) => x.status === "accepted" || x.status === "auto")
      .reduce((s, x) => s + x.aSide.length + x.bSide.length, 0);
    const exceptions = nextMatches.filter((x) => x.status === "rejected").length + unmatched.a.length + unmatched.b.length;
    const pendingReview = nextMatches.filter((x) => x.status === "review").length;
    const value =
      Math.abs(sourceA.stats?.sumAmount ?? 0) + Math.abs(sourceB.stats?.sumAmount ?? 0);
    // Push live stats synchronously so any KPI bar reading from engineStats
    // reflects the change *before* the toast / downstream effects fire.
    setEngineStats(activeReconId, {
      total, matched, pendingReview, exceptions, hasResults: true,
    });
    applyRunResult(activeReconId, { matched, total, exceptions, value });
  };

  const accept = (m: MatchRow) => {
    recordLearning(m, "accept");
    const next = matches.map((x) => x.id === m.id ? { ...x, status: "accepted" as const } : x);
    setMatches(next); syncToRecon(next);
    // If this match was previously rejected and surfaced as an exception, clear it.
    removeException(`EXC-${m.id}`);
    toast.success(`Accepted ${m.id}`, { description: "Learned · dashboard updated" });
  };
  const setReconStatus = useReconciliations((s) => s.setStatus);
  const reject = (m: MatchRow) => {
    recordLearning(m, "reject");
    const next = matches.map((x) => x.id === m.id ? { ...x, status: "rejected" as const } : x);
    // Materialize a real exception in the store so the Exceptions list
    // mirrors the KPI count instead of showing 0 items for a flagged recon.
    upsertException(buildExceptionFromMatch(m), { name: meta.label, role });
    // Sync KPIs first so "Pending review" decrements before the rejection
    // toast announces the change.
    syncToRecon(next);
    setMatches(next);
    // A rejection always parks the recon in review — even if it was the only
    // accepted match. applyRunResult is sticky on review, but if the recon
    // was still in_progress / not_started we explicitly bump it.
    if (activeReconId) setReconStatus(activeReconId, "review");
    toast(`Rejected ${m.id} · sent to exceptions`);
  };


  return (
    <div className="px-6 py-6 max-w-[1600px] mx-auto">
      <PageHeader
        eyebrow={
          reconItem
            ? `${reconItem.id} · ${typeof reconItem.entity === "string" ? reconItem.entity : ""} · ${reconItem.period ?? ""}`
            : (isDemo ? `${recon.id} · ${typeof recon.entity === "string" ? recon.entity : ""} · ${recon.period ?? ""}` : "No reconciliation selected")
        }
        title="AI Reconciliation Engine"
        description={
          reconItem
            ? `${reconItem.name} — match transactions across two sources with explainable AI.`
            : (isDemo
                ? `${recon.name} — match transactions across two sources with explainable AI.`
                : "Create a reconciliation from the Manager, then upload sources to run AI matching.")
        }
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => navigate("/upload")}><Upload className="size-3.5" />Upload data</Button>
            {reconItem && (
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={rollingOver || reconItem.status === "complete"}
                onClick={() => setRolloverOpen(true)}
              >
                <CalendarCheck className="size-3.5" />
                {reconItem.status === "complete" ? "Closed" : "Close & roll over"}
              </Button>
            )}
            <LearningDialog />
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    disabled={!hasResults || running}
                    onClick={recalcFactors}
                  >
                    <RefreshCw className="size-3.5" />Recalculate match factors
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Refresh variance chips on all existing rows for this period without re-running the matcher.</TooltipContent>
            </Tooltip>
            <Button variant="outline" size="sm" className="gap-2"><Download className="size-3.5" />Export</Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button size="sm" disabled={!allowed || running} onClick={runMatchAction} className="gap-2 gradient-ai text-white border-0 hover:opacity-90 disabled:opacity-50">
                    {running ? <><Bot className="size-3.5 animate-pulse" />Running…</> : <><Play className="size-3.5" />Run AI auto-match</>}
                  </Button>
                </span>
              </TooltipTrigger>
              {!allowed && <TooltipContent>Read-only role — switch to Analyst, Manager or Controller to run matches.</TooltipContent>}
            </Tooltip>
          </>
        }
      />

      {reconItem && (
        <div className="mb-3 rounded-lg border border-ai/30 bg-ai/5 px-3 py-2 flex items-center gap-2 text-[12.5px]">
          <Sparkles className="size-3.5 text-ai" />
          <span className="text-muted-foreground">Active reconciliation:</span>
          <span className="font-semibold">{reconItem.name}</span>
          <span className="font-mono text-muted-foreground">{reconItem.id}</span>
        </div>
      )}

      {showEmptyState && (
        <EmptyState
          icon={<Sparkles className="size-6" />}
          title="No data staged for this reconciliation"
          description={
            activeReconId
              ? "Upload both sources (e.g. a bank file and a ledger export) for this reconciliation, then return here to run the match."
              : "Pick a reconciliation from the Manager or create a new one, then upload both sources to run a match."
          }
          action={{
            label: "Upload data",
            to: activeReconId ? `/workspace?tab=upload&reconId=${encodeURIComponent(activeReconId)}` : "/upload",
          }}
        />
      )}

      {usingDemo && (
        <div className="mb-4 rounded-xl border border-warning/30 bg-warning/5 p-3 flex items-center gap-2 text-[13px]">
          <AlertCircle className="size-4 text-warning" />
          <span><span className="font-medium">Demo dataset.</span> {!stagedA && !stagedB ? "Upload both sources" : !stagedA ? "Source A not staged" : "Source B not staged"} {reconItem ? `for ${reconItem.name}` : ""} to run on your own data.</span>
          <Button size="sm" variant="outline" className="ml-auto gap-1.5 h-7" onClick={() => navigate(activeReconId ? `/workspace?tab=upload&reconId=${encodeURIComponent(activeReconId)}` : "/upload")}><Upload className="size-3" />Open Upload Center</Button>
        </div>
      )}

      {!showEmptyState && (<>


      {/* Summary chips */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        <Chip label="1:1 Exact" value={summary.exact} tone="success" />
        <Chip label="1:1 Fuzzy" value={summary.fuzzy} tone="ai" />
        <Chip label="Multi-leg" value={summary.mm} tone="info" />
        <Chip label="Suggested" value={summary.suggested} tone="warning" />
        <Chip label="Unmatched" value={summary.unmatched} tone="danger" />
      </div>

      {carriedCount > 0 && activeReconId && (
        <div className="mb-3 flex items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[12.5px]">
          <CalendarCheck className="size-4 text-warning shrink-0" />
          <span className="flex-1">
            <span className="font-semibold">{carriedCount} carried-forward row{carriedCount === 1 ? "" : "s"}</span>
            {carriedFromPeriod ? <> from <span className="font-medium">{carriedFromPeriod}</span></> : null} included in this run.
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-[11.5px]"
            onClick={() => {
              useEngineStats.getState().clearCarried(activeReconId);
              toast.success("Carry-forward cleared");
            }}
          >
            Clear carry-forward
          </Button>
        </div>
      )}

      {hasResults && (
        <div className="mb-4">
          <ReconBreakdownChart matches={matches} unmatched={unmatched} period={reconItem?.period} />
        </div>
      )}


      {/* Run stepper */}
      <AnimatePresence>
        {running && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="mb-4 rounded-xl border border-ai/30 bg-ai/5 p-4 overflow-hidden">
            <div className="flex items-center gap-3 mb-3">
              <div className="size-7 rounded-md gradient-ai grid place-items-center pulse-ring"><Sparkles className="size-3.5 text-white" /></div>
              <div className="text-sm font-medium">AI is reconciling…</div>
              <span className="ml-auto text-[11px] text-muted-foreground font-mono">{step + 1}/{PHASES.length}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
              {PHASES.map((s, i) => (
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
        <SourcePanel title={`Source A — ${sourceA.name}`} dataset={sourceA} reconCurrency={reconCurrency} carriedCount={carried?.a.length ?? 0} />
        <div className="col-span-12 md:col-span-1 hidden md:flex items-center justify-center">
          <div className="size-10 rounded-full border border-ai/30 bg-ai/5 grid place-items-center">
            <ArrowRightLeft className="size-4 text-ai" />
          </div>
        </div>
        <SourcePanel title={`Source B — ${sourceB.name}`} dataset={sourceB} reconCurrency={reconCurrency} carriedCount={carried?.b.length ?? 0} />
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
            <div className="text-[13px] text-muted-foreground mt-1">Run AI auto-match to identify exact, fuzzy and many-to-many pairings across {sourceA.rows.length.toLocaleString()} × {sourceB.rows.length.toLocaleString()} rows.</div>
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
                {filtered.map((m, i) => {
                  const trust = trustFromConfidence(m.confidence);
                  return (
                  <motion.tr key={m.id}
                    initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.4) }}
                    className={cn("border-b border-border last:border-0 hover:bg-surface-2/60 transition-colors",
                      trust.stripCls,
                      m.status === "accepted" && "bg-success/5",
                      m.status === "rejected" && "bg-danger/5 opacity-60")}>
                    <td className="px-4 py-3 align-top"><MatchTypeBadge type={m.type} /></td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        {m.aSide.map((t) => (<RefChip key={t.id} t={t} />))}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1 font-mono tabular">{fmtCurrency(m.aSide.reduce((a, t) => a + t.amount, 0), reconCurrency)}</div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        {m.bSide.map((t) => (<RefChip key={t.id} t={t} />))}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1 font-mono tabular">{fmtCurrency(m.bSide.reduce((a, t) => a + t.amount, 0), reconCurrency)}</div>
                      <MatchFactors match={m} size="xs" className="mt-2" />
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        <LearnedBadge insight={buildInsight(m, learnPatterns, learnLog)} />
                        <RowApprovalChip matchId={m.id} />
                      </div>
                    </td>
                    <td className={cn("px-4 py-3 text-right font-mono tabular text-[12px] align-top", m.variance === 0 ? "text-muted-foreground" : "text-warning")}>
                      {m.variance === 0 ? "—" : fmtCurrency(m.variance, reconCurrency)}
                    </td>
                    <td className="px-4 py-3 align-top"><ConfidenceBar value={m.confidence} /></td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] gap-1" onClick={() => setSelected(m)}>
                          <Sparkles className="size-3 text-ai" />Why?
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
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-[13px] text-muted-foreground">No matches found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Unmatched */}
      {hasResults && (unmatched.a.length > 0 || unmatched.b.length > 0) && (
        <div className="mt-4 rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
          <button onClick={() => setShowUnmatched((v) => !v)} className="w-full flex items-center gap-3 p-4 border-b border-border hover:bg-surface-2/40 text-left">
            <div className="font-display text-base font-semibold">Unmatched</div>
            <span className="text-[11px] text-muted-foreground">{unmatched.a.length} on Source A · {unmatched.b.length} on Source B</span>
            <ChevronRight className={cn("ml-auto size-4 text-muted-foreground transition-transform", showUnmatched && "rotate-90")} />
          </button>
          <AnimatePresence>
            {showUnmatched && (
              <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-0 divide-x divide-border">
                  <UnmatchedList title="Source A" rows={unmatched.a} reconCurrency={reconCurrency} />
                  <UnmatchedList title="Source B" rows={unmatched.b} reconCurrency={reconCurrency} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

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
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                    <Sparkles className="size-3 text-ai" />Why this match?
                  </div>
                  <WhyThisMatch match={selected} />
                </div>
                <div className="text-[10px] font-mono text-muted-foreground">
                  model: recon-fuzzy-v3.2
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-surface-2 p-3">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Source A</div>
                    {selected.aSide.map((t) => (
                      <div key={t.id} className="mt-1.5 text-[12px]">
                        <div className="font-mono">{t.reference}{t.normalizedRef !== t.reference && <span className="text-ai"> → {t.normalizedRef}</span>}</div>
                        <div className="font-mono tabular text-foreground/80">{fmtCurrency(t.amount, reconCurrency)}</div>
                        <div className="text-muted-foreground">{t.party} · {t.date}</div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg border border-border bg-surface-2 p-3">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Source B</div>
                    {selected.bSide.map((t) => (
                      <div key={t.id} className="mt-1.5 text-[12px]">
                        <div className="font-mono">{t.reference}{t.normalizedRef !== t.reference && <span className="text-ai"> → {t.normalizedRef}</span>}</div>
                        <div className="font-mono tabular text-foreground/80">{fmtCurrency(t.amount, reconCurrency)}</div>
                        <div className="text-muted-foreground">{t.party} · {t.date}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Approval workflow */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
                    Approval workflow
                  </div>
                  <ApprovalPanel match={selected} />
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
      </>)}

      <AlertDialog open={rolloverOpen} onOpenChange={(o) => { if (!rollingOver) setRolloverOpen(o); }}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Close & roll over this period?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                {reconItem ? (
                  <p>
                    Mark <span className="font-semibold text-foreground">{reconItem.id} · {reconItem.name}</span>{" "}
                    ({reconItem.period}) as <span className="font-semibold text-foreground">complete</span> and open
                    a new reconciliation for the next period.
                  </p>
                ) : (
                  <p>This action cannot be undone.</p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>

          {reconItem && rolloverBreakdown && (
            <div className="space-y-3 text-[12.5px]">
              <div className="rounded-lg border border-border bg-surface-2/40 p-3">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Period summary</div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-muted-foreground text-[11px]">Matched</div>
                    <div className="font-mono tabular text-foreground">
                      {rolloverBreakdown.matched.toLocaleString()}
                      <span className="text-muted-foreground">/{rolloverBreakdown.total.toLocaleString()}</span>
                      <span className="ml-1 text-[11px] text-muted-foreground">({rolloverBreakdown.matchedPct}%)</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-[11px]">Unmatched</div>
                    <div className="font-mono tabular text-foreground">{rolloverBreakdown.unmatched.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-[11px]">Carrying over</div>
                    <div className="font-mono tabular text-warning font-semibold">
                      {rolloverBreakdown.exceptionsCount.toLocaleString()} exc.
                    </div>
                  </div>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                  <div className="h-full bg-success" style={{ width: `${rolloverBreakdown.matchedPct}%` }} />
                </div>
              </div>

              {rolloverBreakdown.topCategories.length > 0 ? (
                <div className="rounded-lg border border-border p-3">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
                    Top exception categories
                  </div>
                  <ul className="space-y-1.5">
                    {rolloverBreakdown.topCategories.map((c) => (
                      <li key={c.cause} className="flex items-center justify-between gap-3">
                        <span className="text-foreground capitalize">{c.cause.replace(/_/g, " ")}</span>
                        <span className="font-mono tabular text-muted-foreground">
                          {c.count} · {fmtCurrency(c.impact, reconCurrency, true)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : rolloverBreakdown.exceptionsCount > 0 ? (
                <div className="text-[12px] text-muted-foreground">
                  {rolloverBreakdown.exceptionsCount} open exception(s) will roll over — category breakdown unavailable.
                </div>
              ) : (
                <div className="text-[12px] text-success">No open exceptions — clean rollover.</div>
              )}
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={rollingOver}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={rollingOver || !reconItem}
              onClick={async (e) => {
                e.preventDefault();
                if (!reconItem) return;
                setRollingOver(true);
                try {
                  const next = useReconciliations.getState().closeAndRollover(reconItem.id);
                  if (!next) throw new Error("Roll-over failed");
                  toast.success(`Period closed · rolled into ${next.period}`, {
                    description: `${reconItem.id} marked complete · new ${next.id}`,
                  });
                  setRolloverOpen(false);
                  navigate(`/engine?reconId=${encodeURIComponent(next.id)}`);
                } catch (err) {
                  toast.error("Could not close & roll over", {
                    description: err instanceof Error ? err.message : "Please try again.",
                  });
                } finally {
                  setRollingOver(false);
                }
              }}
            >
              {rollingOver ? "Closing…" : "Close & roll over"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RowApprovalChip({ matchId }: { matchId: string }) {
  const status = useApprovals((s) => s.records[matchId]?.status);
  if (!status || status === "pending") return null;
  return <ApprovalChip status={status} />;
}

function RefChip({ t }: { t: Transaction }) {
  const changed = t.normalizedRef && t.normalizedRef !== t.reference;
  return (
    <span className="font-mono text-[11.5px] px-1.5 py-0.5 rounded bg-surface-2 border border-border">
      {t.reference}{changed && <span className="text-ai"> → {t.normalizedRef}</span>}
    </span>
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

function SourcePanel({ title, dataset, reconCurrency, carriedCount = 0 }: { title: string; dataset: Dataset; reconCurrency: string; carriedCount?: number }) {
  return (
    <div className="col-span-12 md:col-span-5 rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
        <div className="text-[12px] font-semibold truncate">{title}</div>
        <div className="text-[11px] text-muted-foreground font-mono shrink-0">
          {dataset.rows.length.toLocaleString()} rows
          {carriedCount > 0 && <span className="ml-1 text-warning">(incl. {carriedCount} carried)</span>}
        </div>
      </div>
      <div className="max-h-44 overflow-y-auto scrollbar-thin">
        <table className="w-full text-[12px]">
          <tbody>
            {dataset.rows.slice(0, 8).map((t) => (
              <tr key={t.id} className="border-b border-border last:border-0">
                <td className="px-3 py-1.5 font-mono">{t.reference}</td>
                <td className="px-3 py-1.5 text-muted-foreground truncate max-w-[140px]">{t.party}</td>
                <td className="px-3 py-1.5 text-right font-mono tabular">{fmtCurrency(t.amount, reconCurrency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function UnmatchedList({ title, rows, reconCurrency }: { title: string; rows: ParsedTxn[]; reconCurrency: string }) {
  return (
    <div>
      <div className="px-4 py-2 text-[11px] uppercase tracking-wider text-muted-foreground bg-surface-2/40">{title} · {rows.length}</div>
      <div className="max-h-72 overflow-y-auto scrollbar-thin">
        <table className="w-full text-[12px]">
          <tbody>
            {rows.length === 0 && <tr><td className="px-4 py-6 text-center text-muted-foreground">All matched 🎉</td></tr>}
            {rows.map((t) => (
              <tr key={t.id} className="border-b border-border last:border-0">
                <td className="px-3 py-1.5 font-mono">{t.reference}</td>
                <td className="px-3 py-1.5 text-muted-foreground truncate max-w-[140px]">{t.party}</td>
                <td className="px-3 py-1.5 font-mono tabular text-muted-foreground">{t.date}</td>
                <td className="px-3 py-1.5 text-right font-mono tabular">{fmtCurrency(t.amount, reconCurrency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
