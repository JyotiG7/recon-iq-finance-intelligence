import { useState } from "react";
import { Loader2, FileDown, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useExceptions } from "@/lib/stores/exceptions";
import { reconciliations, currentPeriod } from "@/lib/mock/data";
import { buildLearningSignals } from "@/lib/ai/learning";
import { downloadBoardPack } from "@/lib/export/boardPack";
import type { DeltaReport } from "@/lib/ai/delta";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/app/AuthProvider";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  deltaReport?: DeltaReport | null;
  executiveNarrative?: string;
}

const DEFAULT_SECTIONS = {
  summary: true,
  kpis: true,
  exceptions: true,
  recon: true,
  learning: true,
  appendix: false,
};

export function ExportBoardPackDialog({ open, onOpenChange, deltaReport, executiveNarrative }: Props) {
  const items = useExceptions((s) => s.items);
  const audit = useExceptions((s) => s.audit);
  const { user, profile } = useAuth() as any;
  const [sections, setSections] = useState(DEFAULT_SECTIONS);
  const [busy, setBusy] = useState(false);

  const toggle = (k: keyof typeof DEFAULT_SECTIONS) =>
    setSections((s) => ({ ...s, [k]: !s[k] }));

  const handleExport = async () => {
    setBusy(true);
    try {
      const completed = reconciliations.filter((r) => r.status === "complete").length;
      const closeReadiness = Math.round((completed / reconciliations.length) * 100);
      const totalTx = reconciliations.reduce((a, r) => a + r.total, 0);
      const matched = reconciliations.reduce((a, r) => a + r.matched, 0);
      const autoMatchRate = (matched / totalTx) * 100;
      const totalImpact = items.reduce((s, e) => s + e.impact, 0);

      let summary = executiveNarrative ?? "";
      if (sections.summary && !summary) {
        try {
          const { data } = await supabase.functions.invoke("chat-copilot", {
            body: {
              mode: "executive_summary",
              context: {
                period: currentPeriod,
                closeReadiness,
                autoMatchRate: autoMatchRate.toFixed(1),
                exceptionsOpen: items.filter((e) => e.status !== "resolved").length,
                exposure: totalImpact,
                topEntities: deltaReport?.drivers?.slice(0, 3) ?? [],
                metrics: deltaReport?.metrics ?? [],
              },
            },
          });
          summary = data?.summary ?? "";
        } catch { /* noop */ }
      }

      downloadBoardPack({
        orgName: profile?.active_organization_name ?? "Your Organization",
        generatedBy: profile?.full_name ?? user?.email ?? "ReconIQ User",
        period: currentPeriod,
        sections,
        executiveSummary: summary,
        exceptions: items,
        delta: deltaReport ?? null,
        learningSignals: buildLearningSignals(audit),
        closeReadiness,
        autoMatchRate,
        totalImpact,
      });
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  const SECTION_LABELS: Record<keyof typeof DEFAULT_SECTIONS, string> = {
    summary: "Executive Summary (AI-generated)",
    kpis: "KPI Scorecard with deltas",
    exceptions: "Top Exceptions",
    recon: "Reconciliation Health",
    learning: "AI Learning Summary",
    appendix: "Appendix — full exception list",
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-ai" /> Export Board Pack
          </DialogTitle>
          <DialogDescription>
            Generate a CFO-ready PDF for {currentPeriod}. Select the sections to include.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          {(Object.keys(SECTION_LABELS) as (keyof typeof DEFAULT_SECTIONS)[]).map((k) => (
            <label key={k} className="flex items-center gap-3 px-3 py-2 rounded-md border border-border hover:bg-muted/40 cursor-pointer">
              <Checkbox checked={sections[k]} onCheckedChange={() => toggle(k)} />
              <span className="text-sm">{SECTION_LABELS[k]}</span>
            </label>
          ))}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={handleExport} disabled={busy} className="gap-2 gradient-ai text-white border-0">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
            {busy ? "Generating…" : "Generate PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
