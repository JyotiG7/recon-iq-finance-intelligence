import { useState, useCallback, useMemo, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileSpreadsheet, Sparkles, Check, X, Brain, ArrowRight, AlertTriangle, Database, Layers, Clock, FolderKanban, Plus, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfidenceBar } from "@/components/shared/ConfidenceBar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useNavigate, useSearchParams } from "react-router-dom";
import { parseFile, parseCsvText, type ParsedFile, type ParsedSheet } from "@/lib/recon/parseFile";
import { suggestMapping, FIELD_LABELS, CANONICAL_FIELDS } from "@/lib/recon/mapColumns";
import { validateAndBuildDataset } from "@/lib/recon/validate";
import { useUploadStore, useActiveUploadSlot } from "@/lib/stores/upload";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { entities, sampleTransactionsA, sampleTransactionsB } from "@/lib/mock/data";
import { periodLOV, useOrgMetadata } from "@/lib/stores/orgMetadata";
import { useAuth } from "@/app/AuthProvider";
import { resolveCurrency } from "@/lib/recon/currency";
import { useDemoMode } from "@/lib/useDemoMode";
import type { CanonicalField, ColumnMapping, Dataset } from "@/lib/recon/types";
import { fmtCurrency } from "@/lib/format";
import { NewReconciliationDialog } from "@/components/recon/NewReconciliationDialog";
import { logAuditEvent } from "@/lib/audit";
import { useCloudReconHydration } from "@/lib/recon/cloudSync";

type Stage = "drop" | "sheet" | "mapping";
interface Pending {
  fileName: string;
  parsed: ParsedFile; // keep so user can switch sheets without re-upload
  sheetName?: string;
  headers: string[];
  rows: Record<string, unknown>[];
  mapping: ColumnMapping[];
}

export default function UploadCenter() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const isDemo = useDemoMode();

  // ── Reconciliation scoping ─────────────────────────────────────────────
  const reconItems = useReconciliations((s) => s.items);
  const selectedId = useReconciliations((s) => s.selectedId);
  const select = useReconciliations((s) => s.select);
  const updateRecon = useReconciliations((s) => s.update);
  const urlReconId = params.get("reconId");
  const activeReconId = urlReconId || selectedId || null;
  useCloudReconHydration(activeReconId);
  const activeRecon = useMemo(
    () => reconItems.find((r) => r.id === activeReconId) ?? null,
    [reconItems, activeReconId],
  );

  // Sync URL ↔ store
  useEffect(() => {
    if (urlReconId && urlReconId !== selectedId) select(urlReconId);
  }, [urlReconId, selectedId, select]);

  const pickRecon = (id: string) => {
    select(id);
    const next = new URLSearchParams(params);
    next.set("reconId", id);
    setParams(next, { replace: true });
  };

  const setSource = useUploadStore((s) => s.setSource);
  const clearSource = useUploadStore((s) => s.clearSource);
  const slot = useActiveUploadSlot(activeReconId);
  const { sourceA, sourceB, sourceAStagedAt, sourceBStagedAt } = slot;
  const { org } = useAuth();
  const orgExtras = useOrgMetadata((s) => s.get(org?.id));
  const activeCurrency = resolveCurrency({
    sourceA,
    sourceB,
    orgDefault: orgExtras.defaultCurrency,
    reconDefault: activeRecon?.currency,
    fallback: "USD",
  });

  const [createReconOpen, setCreateReconOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("drop");
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  const scoped = !!activeRecon;

  const buildPendingFromSheet = (parsed: ParsedFile, sheet: ParsedSheet): Pending => {
    const mapping = suggestMapping(sheet.headers, sheet.rows);
    return { fileName: parsed.fileName, parsed, sheetName: sheet.sheetName, headers: sheet.headers, rows: sheet.rows, mapping };
  };

  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0]; if (!file) return;
    setBusy(true);
    try {
      const parsed = await parseFile(file);
      const usable = parsed.sheets.filter((s) => s.headers.length > 0);
      if (!usable.length) { toast.error("No data found in file"); return; }
      if (usable.length > 1) {
        // Multi-sheet → show picker
        setPending({ fileName: parsed.fileName, parsed: { ...parsed, sheets: usable }, headers: [], rows: [], mapping: [] });
        setStage("sheet");
        toast.message(`Found ${usable.length} sheets · pick one to continue`);
      } else {
        setPending(buildPendingFromSheet(parsed, usable[0]));
        setStage("mapping");
        toast.success(`Parsed ${usable[0].rows.length} rows · ${usable[0].headers.length} columns`);
      }
    } catch (e) {
      toast.error("Could not parse file", { description: String(e) });
    } finally { setBusy(false); }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, multiple: false,
    accept: { "text/csv": [".csv"], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"], "application/vnd.ms-excel": [".xls"] },
  });

  const pickSheet = (sheet: ParsedSheet) => {
    if (!pending) return;
    setPending(buildPendingFromSheet(pending.parsed, sheet));
    setStage("mapping");
    toast.success(`Using sheet "${sheet.sheetName}" · ${sheet.rows.length} rows`);
  };

  const seedDemo = (which: "ledger" | "bank") => {
    const headers = which === "ledger"
      ? ["InvoiceNumber", "InvDate", "Customer Name", "Amt (USD)", "Description", "PONum"]
      : ["TxnRef", "Posting Date", "Payer", "Amount", "Narration"];
    const data = (which === "ledger" ? sampleTransactionsA : sampleTransactionsB).map((t) =>
      which === "ledger"
        ? { InvoiceNumber: t.reference, InvDate: t.date, "Customer Name": t.party, "Amt (USD)": t.amount, Description: t.description, PONum: `PO-${t.id}` }
        : { TxnRef: t.reference, "Posting Date": t.date, Payer: t.party, Amount: t.amount, Narration: t.description },
    );
    const csv = [headers.join(","), ...data.map((r: Record<string, unknown>) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(","))].join("\n");
    const sheet = parseCsvText(csv);
    const parsed: ParsedFile = { fileName: which === "ledger" ? "demo_ar_ledger_nov26.csv" : "demo_bank_statement_nov26.csv", sheets: [sheet] };
    setPending(buildPendingFromSheet(parsed, sheet));
    setStage("mapping");
  };

  const updateMapping = (source: string, target: CanonicalField) => {
    if (!pending) return;
    setPending({
      ...pending,
      mapping: pending.mapping.map((m) => {
        if (m.source === source) return { ...m, target, confidence: target === "ignore" ? 0 : Math.max(m.confidence, 70) };
        if (m.target === target && target !== "ignore") return { ...m, target: "ignore", confidence: 0 };
        return m;
      }),
    });
  };

  const validated: Dataset | null = useMemo(() => {
    if (!pending || stage !== "mapping") return null;
    return validateAndBuildDataset({
      fileName: pending.fileName, sheetName: pending.sheetName, side: "A",
      headers: pending.headers, rows: pending.rows, mapping: pending.mapping,
    });
  }, [pending, stage]);

  const previewCurrency = validated
    ? resolveCurrency({
      sourceA: validated,
      orgDefault: orgExtras.defaultCurrency,
      reconDefault: activeRecon?.currency,
      fallback: activeCurrency,
    })
    : activeCurrency;

  const avgConf = pending && stage === "mapping"
    ? Math.round(pending.mapping.filter((m) => m.target !== "ignore").reduce((s, m) => s + m.confidence, 0) / Math.max(1, pending.mapping.filter((m) => m.target !== "ignore").length))
    : 0;

  const stageDataset = (side: "A" | "B") => {
    if (!validated) return;
    if (!activeReconId) { toast.error("Pick a reconciliation first"); return; }
    const ds: Dataset = { ...validated, side };
    setSource(activeReconId, side, ds);
    if (!isDemo) {
      void logAuditEvent("upload.staged", activeReconId, {
        side,
        reconciliation: activeRecon?.name ?? activeReconId,
        source_file: ds.sourceFile,
        sheet_name: ds.sheetName ?? null,
        rows: ds.stats.validRows,
        sum_amount: ds.stats.sumAmount,
        currencies: ds.stats.currencies,
      });
    }
    toast.success(`Staged as Source ${side}`, { description: `${ds.stats.validRows.toLocaleString()} rows · ${activeRecon?.name ?? activeReconId}` });
    if (pending && pending.parsed.sheets.length > 1) {
      const otherStaged = side === "A" ? sourceB : sourceA;
      if (!otherStaged) {
        setStage("sheet");
        toast.message("Pick another sheet for the second side, or upload a different file.");
        return;
      }
    }
    setPending(null); setStage("drop");
  };

  return (
    <div className="px-6 py-6 max-w-[1400px] mx-auto">
      <PageHeader
        eyebrow="Smart upload"
        title="Upload Center"
        description="Drop your ledger or bank statements. AI maps columns, normalizes references, and validates the data — no manual cleanup."
        actions={
          isDemo ? (
            <>
              <Button size="sm" variant="outline" disabled={!scoped} onClick={() => seedDemo("ledger")} className="gap-2"><FileSpreadsheet className="size-3.5" />Demo ledger</Button>
              <Button size="sm" variant="outline" disabled={!scoped} onClick={() => seedDemo("bank")} className="gap-2"><Database className="size-3.5" />Demo bank</Button>
            </>
          ) : null
        }
      />

      {/* Reconciliation scope */}
      <ReconScopeBar
        recon={activeRecon}
        items={reconItems}
        onPick={pickRecon}
        onCreate={() => setCreateReconOpen(true)}
        onPeriodChange={(period) => {
          if (activeRecon) {
            updateRecon(activeRecon.id, { period });
            toast.success(`Period set to ${period}`);
          }
        }}
      />

      {!scoped ? (
        <ReconBlocker
          items={reconItems}
          onPick={pickRecon}
          onCreate={() => setCreateReconOpen(true)}
        />
      ) : (
        <>
          {/* Staged datasets for this reconciliation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
            <StagedCard side="A" ds={sourceA} currency={activeCurrency} stagedAt={sourceAStagedAt} onClear={() => clearSource(activeReconId!, "A")} />
            <StagedCard side="B" ds={sourceB} currency={activeCurrency} stagedAt={sourceBStagedAt} onClear={() => clearSource(activeReconId!, "B")} />
          </div>
          {sourceA && sourceB && (
            <div className="mb-6 rounded-xl border border-ai/30 bg-ai/5 p-4 flex items-center gap-3">
              <Sparkles className="size-4 text-ai" />
              <div className="text-sm">
                <span className="font-medium">Both sources staged for {activeRecon?.name}.</span>{" "}
                <span className="text-muted-foreground">Run the AI auto-match in the Reconciliation Engine.</span>
              </div>
              <Button size="sm" className="ml-auto gradient-ai text-white border-0 hover:opacity-90 gap-2" onClick={() => navigate(`/engine?reconId=${encodeURIComponent(activeReconId!)}`)}>
                Open Reconciliation Engine <ArrowRight className="size-3.5" />
              </Button>
            </div>
          )}
        </>
      )}

      {/* Dropzone */}
      {scoped && stage === "drop" && (
        <div {...getRootProps()} className={cn(
          "rounded-xl border-2 border-dashed p-10 text-center transition-colors cursor-pointer bg-surface-1 shadow-glass",
          isDragActive ? "border-ai bg-ai/5" : "border-border hover:border-ai/50",
          busy && "opacity-60 pointer-events-none",
        )}>
          <input {...getInputProps()} />
          <div className="size-14 rounded-2xl gradient-ai grid place-items-center mx-auto mb-4 shadow-elev">
            <Upload className="size-6 text-white" />
          </div>
          <div className="font-display text-lg font-semibold">{busy ? "Parsing…" : "Drop your Excel or CSV here"}</div>
          <div className="text-[13px] text-muted-foreground mt-1">.xlsx, .xls, .csv · multi-sheet workbooks supported · stays on this device</div>
          <Button size="sm" variant="outline" className="mt-4">Browse files</Button>
        </div>
      )}

      {/* Sheet picker */}
      <AnimatePresence>
        {stage === "sheet" && pending && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-3 flex items-center gap-3 mb-4">
              <FileSpreadsheet className="size-5 text-success" />
              <div className="flex-1">
                <div className="text-[13px] font-medium">{pending.fileName}</div>
                <div className="text-[11px] text-muted-foreground">{pending.parsed.sheets.length} sheets detected</div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => { setPending(null); setStage("drop"); }}><X className="size-3.5" /></Button>
            </div>
            <div className="rounded-xl border border-ai/30 bg-ai/5 p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="size-7 rounded-md gradient-ai grid place-items-center"><Layers className="size-3.5 text-white" /></div>
                <div className="font-display font-semibold text-sm">Pick a worksheet</div>
                <span className="ml-auto text-[11px] text-muted-foreground">Choose which sheet to use for this source</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {pending.parsed.sheets.map((s) => (
                  <button key={s.sheetName} onClick={() => pickSheet(s)} className="text-left rounded-lg border border-border bg-surface-1 hover:border-ai hover:bg-ai/5 transition-colors p-3 group">
                    <div className="flex items-center gap-2">
                      <Layers className="size-3.5 text-ai" />
                      <div className="font-mono text-[13px] font-medium truncate">{s.sheetName}</div>
                      <ArrowRight className="size-3.5 ml-auto text-muted-foreground group-hover:text-ai transition-colors" />
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-1 font-mono">{s.rows.length.toLocaleString()} rows · {s.headers.length} cols</div>
                    <div className="mt-2 text-[11px] text-muted-foreground truncate">
                      {s.headers.slice(0, 4).join(" · ")}{s.headers.length > 4 ? "…" : ""}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mapping + preview */}
      <AnimatePresence>
        {stage === "mapping" && pending && validated && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-3 flex items-center gap-3 mb-4">
              <FileSpreadsheet className="size-5 text-success" />
              <div className="flex-1">
                <div className="text-[13px] font-medium">{pending.fileName}{pending.sheetName ? ` · ${pending.sheetName}` : ""}</div>
                <div className="text-[11px] text-muted-foreground">{pending.rows.length.toLocaleString()} rows · {pending.headers.length} columns</div>
              </div>
              {pending.parsed.sheets.length > 1 && (
                <Button size="sm" variant="ghost" className="gap-1.5 h-7 text-[11.5px]" onClick={() => setStage("sheet")}>
                  <Layers className="size-3" />Switch sheet
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => { setPending(null); setStage("drop"); }}><X className="size-3.5" /></Button>
            </div>

            {/* AI mapper */}
            <div className="rounded-xl border border-ai/30 bg-ai/5 shadow-glass overflow-hidden mb-4">
              <div className="p-4 border-b border-ai/20 flex items-center gap-2">
                <div className="size-7 rounded-md gradient-ai grid place-items-center"><Brain className="size-3.5 text-white" /></div>
                <div className="font-display font-semibold text-sm">AI column mapper</div>
                <span className="ml-auto text-[11px] text-muted-foreground">{pending.headers.length} columns · avg confidence <span className="font-mono text-foreground">{avgConf}%</span></span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                    <th className="px-4 py-2 font-medium">Source column</th>
                    <th className="px-4 py-2"></th>
                    <th className="px-4 py-2 font-medium">Mapped to</th>
                    <th className="px-4 py-2 font-medium">Confidence</th>
                    <th className="px-4 py-2 font-medium">Sample</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.mapping.map((c) => {
                    const sample = pending.rows.slice(0, 3).map((r) => r[c.source]).filter((x) => x !== "" && x != null).map(String).join(" · ");
                    return (
                      <tr key={c.source} className="border-b border-border last:border-0">
                        <td className="px-4 py-2 font-mono text-[12.5px]">{c.source}</td>
                        <td className="px-4 py-2"><ArrowRight className="size-3.5 text-ai" /></td>
                        <td className="px-4 py-2">
                          <Select value={c.target} onValueChange={(v) => updateMapping(c.source, v as CanonicalField)}>
                            <SelectTrigger className="h-8 w-[160px] text-[12.5px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {CANONICAL_FIELDS.map((f) => (
                                <SelectItem key={f} value={f} className="text-[12.5px]">{FIELD_LABELS[f]}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-4 py-2 w-[160px]">{c.target === "ignore" ? <span className="text-[11px] text-muted-foreground">—</span> : <ConfidenceBar value={c.confidence} />}</td>
                        <td className="px-4 py-2 text-[12px] text-muted-foreground truncate max-w-[260px]">{sample || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ValidationBanner ds={validated} />

            <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-border flex items-center gap-2">
                <div className="font-display font-semibold text-sm">Preview</div>
                <span className="text-[11px] text-muted-foreground">First {Math.min(50, validated.rows.length)} of {validated.rows.length.toLocaleString()} valid rows</span>
                <span className="ml-auto text-[11px] text-muted-foreground">Sum: <span className="font-mono text-foreground">{fmtCurrency(validated.stats.sumAmount, previewCurrency)}</span> · Range {validated.stats.minDate ?? "—"} → {validated.stats.maxDate ?? "—"}</span>
              </div>
              <div className="overflow-x-auto scrollbar-thin max-h-[360px]">
                <table className="w-full text-[12.5px]">
                  <thead className="sticky top-0 bg-surface-2/80 backdrop-blur">
                    <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                      <th className="px-3 py-2 font-medium">Reference</th>
                      <th className="px-3 py-2 font-medium">Normalized</th>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium text-right">Amount</th>
                      <th className="px-3 py-2 font-medium">Party</th>
                      <th className="px-3 py-2 font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validated.rows.slice(0, 50).map((r) => {
                      const changed = r.reference !== r.normalizedRef;
                      return (
                        <tr key={r.id} className="border-b border-border last:border-0 hover:bg-surface-2/50">
                          <td className="px-3 py-1.5 font-mono">{r.reference}</td>
                          <td className="px-3 py-1.5 font-mono">{changed ? <span className="text-ai">{r.normalizedRef}</span> : <span className="text-muted-foreground">{r.normalizedRef}</span>}</td>
                          <td className="px-3 py-1.5 font-mono tabular text-muted-foreground">{r.date}</td>
                          <td className="px-3 py-1.5 font-mono tabular text-right">{fmtCurrency(r.amount, previewCurrency)}</td>
                          <td className="px-3 py-1.5 truncate max-w-[160px]">{r.party}</td>
                          <td className="px-3 py-1.5 text-muted-foreground truncate max-w-[260px]">{r.description}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-[12px] text-muted-foreground">Stage this dataset as one side of the reconciliation.</div>
              <Button size="sm" variant="outline" className="ml-auto gap-2" disabled={validated.stats.errors > 0 || validated.stats.validRows === 0} onClick={() => stageDataset("A")}>
                Use as Source A {sourceA && <Check className="size-3.5 text-success" />}
              </Button>
              <Button size="sm" className="gap-2 gradient-ai text-white border-0 hover:opacity-90" disabled={validated.stats.errors > 0 || validated.stats.validRows === 0} onClick={() => stageDataset("B")}>
                <Sparkles className="size-3.5" />Use as Source B {sourceB && <Check className="size-3.5 text-white" />}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <NewReconciliationDialog open={createReconOpen} onOpenChange={setCreateReconOpen} />
    </div>
  );
}

function ReconScopeBar({
  recon,
  items,
  onPick,
  onCreate,
  onPeriodChange,
}: {
  recon: ReturnType<typeof useReconciliations.getState>["items"][number] | null;
  items: ReturnType<typeof useReconciliations.getState>["items"];
  onPick: (id: string) => void;
  onCreate: () => void;
  onPeriodChange: (period: string) => void;
}) {
  const { org } = useAuth();
  const entityName = (code: string) =>
    entities.find((e) => e.code === code)?.name ?? (code === org?.id ? org?.name ?? "Organization" : code);
  const orgExtras = useOrgMetadata((s) => s.get(org?.id));
  const slot = useActiveUploadSlot(recon?.id);
  const periods = useMemo(() => {
    const list = periodLOV();
    if (recon?.period && !list.includes(recon.period)) list.unshift(recon.period);
    return list;
  }, [recon?.period]);
  // Currency priority: detected from staged data sheet → org default → recon default.
  const displayCurrency = resolveCurrency({
    sourceA: slot.sourceA,
    sourceB: slot.sourceB,
    orgDefault: orgExtras.defaultCurrency,
    reconDefault: recon?.currency,
  });
  if (!recon) return null;
  return (
    <div className="mb-4 rounded-xl border border-ai/30 bg-ai/5 p-3 flex flex-wrap items-center gap-3">
      <div className="size-8 rounded-lg gradient-ai grid place-items-center shrink-0">
        <FolderKanban className="size-4 text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Uploading data into</div>
        <div className="text-sm font-semibold truncate">
          {recon.name} <span className="font-mono text-[11.5px] text-muted-foreground ml-1">{recon.id}</span>
        </div>
        <div className="text-[11.5px] text-muted-foreground">
          {recon.type} · {entityName(recon.entity)} · {displayCurrency}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex flex-col gap-0.5">
          <label className="text-[9.5px] uppercase tracking-wider text-muted-foreground font-medium px-0.5">Period</label>
          <Select value={recon.period} onValueChange={onPeriodChange}>
            <SelectTrigger className="h-8 w-[140px] text-[12.5px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem key={p} value={p} className="text-[12.5px]">{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-0.5">
          <label className="text-[9.5px] uppercase tracking-wider text-muted-foreground font-medium px-0.5">Reconciliation</label>
          <Select value={recon.id} onValueChange={onPick}>
            <SelectTrigger className="h-8 w-[220px] text-[12.5px]">
              <Pencil className="size-3 mr-1.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((r) => (
                <SelectItem key={r.id} value={r.id} className="text-[12.5px]">
                  {r.name} <span className="text-muted-foreground ml-1">· {r.id}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5 h-8 mt-[18px]" onClick={onCreate}>
          <Plus className="size-3.5" /> New
        </Button>
      </div>
    </div>
  );
}

function ReconBlocker({
  items,
  onPick,
  onCreate,
}: {
  items: ReturnType<typeof useReconciliations.getState>["items"];
  onPick: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <div className="rounded-xl border-2 border-dashed border-border bg-surface-1 shadow-glass p-10 text-center">
      <div className="size-14 rounded-2xl bg-ai/10 grid place-items-center mx-auto mb-4">
        <FolderKanban className="size-6 text-ai" />
      </div>
      <div className="font-display text-lg font-semibold">Pick a reconciliation to upload data into</div>
      <p className="text-[13px] text-muted-foreground mt-1 max-w-md mx-auto">
        Files you stage will be scoped to that reconciliation. Each reconciliation keeps its own Source A and Source B.
      </p>
      <div className="mt-5 flex items-center justify-center gap-2">
        <Select onValueChange={onPick}>
          <SelectTrigger className="h-9 w-[280px]">
            <SelectValue placeholder="Choose a reconciliation…" />
          </SelectTrigger>
          <SelectContent>
            {items.length === 0 && (
              <div className="px-2 py-1.5 text-[12px] text-muted-foreground">No reconciliations yet.</div>
            )}
            {items.map((r) => (
              <SelectItem key={r.id} value={r.id} className="text-[12.5px]">
                {r.name} <span className="text-muted-foreground ml-1">· {r.id}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="sm" className="gap-1.5 h-9" onClick={onCreate}>
          <Plus className="size-3.5" /> New reconciliation
        </Button>
      </div>
    </div>
  );
}

function ValidationBanner({ ds }: { ds: Dataset }) {
  const tone = ds.stats.errors > 0 ? "danger" : ds.stats.warnings > 0 ? "warning" : "success";
  const cls = {
    success: "border-success/30 bg-success/5 text-success",
    warning: "border-warning/30 bg-warning/5 text-warning",
    danger: "border-danger/30 bg-danger/5 text-danger",
  }[tone];
  const Icon = tone === "success" ? Check : AlertTriangle;
  return (
    <div className={cn("rounded-xl border p-3 mb-4", cls)}>
      <div className="flex items-center gap-2 text-[13px] font-medium">
        <Icon className="size-4" />
        {ds.stats.errors > 0
          ? `${ds.stats.errors} errors found · fix or change column mapping before staging`
          : `Validation passed · ${ds.stats.validRows.toLocaleString()} rows · ${ds.stats.warnings} warnings`}
      </div>
      {ds.issues.length > 0 && (
        <ul className="mt-2 space-y-0.5 max-h-32 overflow-y-auto scrollbar-thin">
          {ds.issues.slice(0, 12).map((it, i) => (
            <li key={i} className="text-[11.5px] font-mono opacity-80">
              {it.rowIndex > 0 ? `row ${it.rowIndex}` : "schema"} · {it.level} · {it.message}
            </li>
          ))}
          {ds.issues.length > 12 && <li className="text-[11px] opacity-60">+ {ds.issues.length - 12} more</li>}
        </ul>
      )}
    </div>
  );
}

function relTime(t?: number) {
  if (!t) return "";
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function StagedCard({ side, ds, currency, stagedAt, onClear }: { side: "A" | "B"; ds?: Dataset; currency: string; stagedAt?: number; onClear: () => void }) {
  if (!ds) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface-1/50 p-4">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Source {side}</div>
        <div className="text-[13px] mt-1 text-muted-foreground">Not staged — upload a file or load a demo dataset below.</div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-success/30 bg-success/5 p-4">
      <div className="flex items-center gap-2">
        <div className="text-[11px] uppercase tracking-wider text-success">Source {side} · staged</div>
        {stagedAt && <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1"><Clock className="size-3" />{relTime(stagedAt)}</span>}
        <button onClick={onClear} className="ml-auto text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>
      </div>
      <div className="text-[13px] font-medium mt-1 truncate">{ds.name}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5 font-mono">
        {ds.stats.validRows.toLocaleString()} rows · {fmtCurrency(ds.stats.sumAmount, currency)} · {ds.stats.minDate ?? "—"} → {ds.stats.maxDate ?? "—"}
      </div>
    </div>
  );
}
