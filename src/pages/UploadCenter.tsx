import { useState, useCallback, useMemo } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileSpreadsheet, Sparkles, Check, X, Brain, ArrowRight, AlertTriangle, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfidenceBar } from "@/components/shared/ConfidenceBar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { parseFile, parseCsvText } from "@/lib/recon/parseFile";
import { suggestMapping, FIELD_LABELS, CANONICAL_FIELDS } from "@/lib/recon/mapColumns";
import { validateAndBuildDataset } from "@/lib/recon/validate";
import { normalizeReference } from "@/lib/recon/normalize";
import { useUploadStore } from "@/lib/stores/upload";
import { sampleTransactionsA, sampleTransactionsB } from "@/lib/mock/data";
import type { CanonicalField, ColumnMapping, Dataset } from "@/lib/recon/types";
import { fmtCurrency } from "@/lib/format";

type Stage = "drop" | "mapping" | "preview";
interface Pending {
  fileName: string;
  sheetName?: string;
  headers: string[];
  rows: Record<string, unknown>[];
  mapping: ColumnMapping[];
}

export default function UploadCenter() {
  const navigate = useNavigate();
  const { sourceA, sourceB, setSource, clearSource } = useUploadStore();
  const [stage, setStage] = useState<Stage>("drop");
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0];
    if (!file) return;
    setBusy(true);
    try {
      const parsed = await parseFile(file);
      const sheet = parsed.sheets[0];
      if (!sheet || !sheet.headers.length) { toast.error("No data found in file"); return; }
      const mapping = suggestMapping(sheet.headers, sheet.rows);
      setPending({ fileName: parsed.fileName, sheetName: sheet.sheetName, headers: sheet.headers, rows: sheet.rows, mapping });
      setStage("mapping");
      toast.success(`Parsed ${sheet.rows.length} rows · ${sheet.headers.length} columns`);
    } catch (e) {
      toast.error("Could not parse file", { description: String(e) });
    } finally {
      setBusy(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, multiple: false,
    accept: { "text/csv": [".csv"], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"], "application/vnd.ms-excel": [".xls"] },
  });

  const seedDemo = (which: "ledger" | "bank") => {
    const headers = which === "ledger"
      ? ["InvoiceNumber", "InvDate", "Customer Name", "Amt (USD)", "Description", "PONum"]
      : ["TxnRef", "Posting Date", "Payer", "Amount", "Narration"];
    const data = (which === "ledger" ? sampleTransactionsA : sampleTransactionsB).map((t) =>
      which === "ledger"
        ? { InvoiceNumber: t.reference, InvDate: t.date, "Customer Name": t.party, "Amt (USD)": t.amount, Description: t.description, PONum: `PO-${t.id}` }
        : { TxnRef: t.reference, "Posting Date": t.date, Payer: t.party, Amount: t.amount, Narration: t.description },
    );
    // round-trip through CSV to exercise the real parse pipeline
    const csv = [headers.join(","), ...data.map((r: Record<string, unknown>) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(","))].join("\n");
    const sheet = parseCsvText(csv);
    const mapping = suggestMapping(sheet.headers, sheet.rows);
    setPending({
      fileName: which === "ledger" ? "demo_ar_ledger_nov26.csv" : "demo_bank_statement_nov26.csv",
      sheetName: undefined, headers: sheet.headers, rows: sheet.rows, mapping,
    });
    setStage("mapping");
  };

  const updateMapping = (source: string, target: CanonicalField) => {
    if (!pending) return;
    setPending({
      ...pending,
      mapping: pending.mapping.map((m) => {
        if (m.source === source) return { ...m, target, confidence: target === "ignore" ? 0 : Math.max(m.confidence, 70) };
        // ensure uniqueness
        if (m.target === target && target !== "ignore") return { ...m, target: "ignore", confidence: 0 };
        return m;
      }),
    });
  };

  const validated: Dataset | null = useMemo(() => {
    if (!pending) return null;
    return validateAndBuildDataset({
      fileName: pending.fileName, sheetName: pending.sheetName, side: "A",
      headers: pending.headers, rows: pending.rows, mapping: pending.mapping,
    });
  }, [pending]);

  const stage_ = pending ? stage : "drop";
  const avgConf = pending ? Math.round(pending.mapping.filter((m) => m.target !== "ignore").reduce((s, m) => s + m.confidence, 0) / Math.max(1, pending.mapping.filter((m) => m.target !== "ignore").length)) : 0;

  const stageDataset = (side: "A" | "B") => {
    if (!validated) return;
    const ds: Dataset = { ...validated, side };
    setSource(side, ds);
    toast.success(`Staged as Source ${side}`, { description: `${ds.stats.validRows.toLocaleString()} rows · ${ds.stats.errors} errors` });
    setPending(null); setStage("drop");
  };

  return (
    <div className="px-6 py-6 max-w-[1400px] mx-auto">
      <PageHeader
        eyebrow="Smart upload"
        title="Upload Center"
        description="Drop your ledger or bank statements. AI maps columns, normalizes references, and validates the data — no manual cleanup."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => seedDemo("ledger")} className="gap-2"><FileSpreadsheet className="size-3.5" />Demo ledger</Button>
            <Button size="sm" variant="outline" onClick={() => seedDemo("bank")} className="gap-2"><Database className="size-3.5" />Demo bank</Button>
          </>
        }
      />

      {/* Staged datasets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
        <StagedCard side="A" ds={sourceA} onClear={() => clearSource("A")} />
        <StagedCard side="B" ds={sourceB} onClear={() => clearSource("B")} />
      </div>
      {sourceA && sourceB && (
        <div className="mb-6 rounded-xl border border-ai/30 bg-ai/5 p-4 flex items-center gap-3">
          <Sparkles className="size-4 text-ai" />
          <div className="text-sm">
            <span className="font-medium">Both sources staged.</span>{" "}
            <span className="text-muted-foreground">Run the AI auto-match in the Reconciliation Engine.</span>
          </div>
          <Button size="sm" className="ml-auto gradient-ai text-white border-0 hover:opacity-90 gap-2" onClick={() => navigate("/engine")}>
            Open Reconciliation Engine <ArrowRight className="size-3.5" />
          </Button>
        </div>
      )}

      {/* Dropzone */}
      {stage_ === "drop" && (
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
          <div className="text-[13px] text-muted-foreground mt-1">.xlsx, .xls, .csv · up to 50 MB · single file at a time</div>
          <Button size="sm" variant="outline" className="mt-4">Browse files</Button>
        </div>
      )}

      {/* Mapping + preview */}
      <AnimatePresence>
        {pending && validated && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {/* file chip */}
            <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-3 flex items-center gap-3 mb-4">
              <FileSpreadsheet className="size-5 text-success" />
              <div className="flex-1">
                <div className="text-[13px] font-medium">{pending.fileName}</div>
                <div className="text-[11px] text-muted-foreground">{pending.rows.length.toLocaleString()} rows · {pending.headers.length} columns{pending.sheetName ? ` · sheet ${pending.sheetName}` : ""}</div>
              </div>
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

            {/* Validation banner */}
            <ValidationBanner ds={validated} />

            {/* Preview */}
            <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-border flex items-center gap-2">
                <div className="font-display font-semibold text-sm">Preview</div>
                <span className="text-[11px] text-muted-foreground">First {Math.min(50, validated.rows.length)} of {validated.rows.length.toLocaleString()} valid rows</span>
                <span className="ml-auto text-[11px] text-muted-foreground">Sum: <span className="font-mono text-foreground">{fmtCurrency(validated.stats.sumAmount)}</span> · Range {validated.stats.minDate ?? "—"} → {validated.stats.maxDate ?? "—"}</span>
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
                          <td className="px-3 py-1.5 font-mono tabular text-right">{fmtCurrency(r.amount)}</td>
                          <td className="px-3 py-1.5 truncate max-w-[160px]">{r.party}</td>
                          <td className="px-3 py-1.5 text-muted-foreground truncate max-w-[260px]">{r.description}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stage actions */}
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

function StagedCard({ side, ds, onClear }: { side: "A" | "B"; ds?: Dataset; onClear: () => void }) {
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
        <button onClick={onClear} className="ml-auto text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>
      </div>
      <div className="text-[13px] font-medium mt-1 truncate">{ds.name}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5 font-mono">
        {ds.stats.validRows.toLocaleString()} rows · {fmtCurrency(ds.stats.sumAmount)} · {ds.stats.minDate ?? "—"} → {ds.stats.maxDate ?? "—"}
      </div>
    </div>
  );
}

// keep normalizeReference reachable so TS doesn't whine if unused later
void normalizeReference;
