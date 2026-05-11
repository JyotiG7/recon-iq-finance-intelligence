import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileSpreadsheet, Sparkles, Check, X, Brain, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfidenceBar } from "@/components/shared/ConfidenceBar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const SUGGESTED_COLUMNS = [
  { source: "InvoiceNumber", target: "reference", confidence: 98 },
  { source: "InvDate", target: "date", confidence: 96 },
  { source: "Customer Name", target: "party", confidence: 94 },
  { source: "Amt (USD)", target: "amount", confidence: 99 },
  { source: "Description", target: "memo", confidence: 86 },
  { source: "PONum", target: "secondary_ref", confidence: 72 },
];

export default function UploadCenter() {
  const [files, setFiles] = useState<{ name: string; size: string; progress: number; done: boolean }[]>([]);
  const [step, setStep] = useState<"drop" | "mapping" | "preview">("drop");

  const onDrop = useCallback((accepted: File[]) => {
    const newFiles = accepted.map((f) => ({ name: f.name, size: `${(f.size / 1024).toFixed(0)} KB`, progress: 0, done: false }));
    setFiles((prev) => [...prev, ...newFiles]);
    newFiles.forEach((_, idx) => {
      const total = files.length + idx;
      let p = 0;
      const interval = setInterval(() => {
        p += 12;
        setFiles((arr) => arr.map((f, i) => i === total ? { ...f, progress: Math.min(p, 100), done: p >= 100 } : f));
        if (p >= 100) { clearInterval(interval); setTimeout(() => setStep("mapping"), 300); }
      }, 90);
    });
  }, [files.length]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { "text/csv": [".csv"], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"] },
  });

  const seedDemo = () => {
    setFiles([{ name: "ar_top50_nov26.xlsx", size: "412 KB", progress: 100, done: true }]);
    setStep("mapping");
  };

  return (
    <div className="px-6 py-6 max-w-[1400px] mx-auto">
      <PageHeader
        eyebrow="Smart upload"
        title="Upload Center"
        description="Drag-drop your ledger or bank statements. AI maps columns, normalizes references, and validates the data."
        actions={<Button size="sm" variant="outline" onClick={seedDemo} className="gap-2"><FileSpreadsheet className="size-3.5" />Use demo file</Button>}
      />

      <div {...getRootProps()} className={cn(
        "rounded-xl border-2 border-dashed p-10 text-center transition-colors cursor-pointer bg-surface-1 shadow-glass",
        isDragActive ? "border-ai bg-ai/5" : "border-border hover:border-ai/50",
      )}>
        <input {...getInputProps()} />
        <div className="size-14 rounded-2xl gradient-ai grid place-items-center mx-auto mb-4 shadow-elev">
          <Upload className="size-6 text-white" />
        </div>
        <div className="font-display text-lg font-semibold">Drop your Excel or CSV here</div>
        <div className="text-[13px] text-muted-foreground mt-1">.xlsx, .csv · up to 50 MB · multiple files supported</div>
        <Button size="sm" variant="outline" className="mt-4">Browse files</Button>
      </div>

      <AnimatePresence>
        {files.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl border border-border bg-surface-1 shadow-glass p-4">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-3">Files</div>
            <ul className="space-y-2">
              {files.map((f, i) => (
                <li key={i} className="flex items-center gap-3 rounded-md border border-border bg-surface-2 p-2.5">
                  <FileSpreadsheet className="size-5 text-success" />
                  <div className="flex-1">
                    <div className="text-[13px] font-medium">{f.name}</div>
                    <div className="text-[11px] text-muted-foreground">{f.size}</div>
                  </div>
                  <div className="w-32">
                    <div className="h-1.5 rounded-full bg-surface-3 overflow-hidden">
                      <div className="h-full gradient-ai rounded-full transition-all" style={{ width: `${f.progress}%` }} />
                    </div>
                  </div>
                  {f.done ? <Check className="size-4 text-success" /> : <span className="text-[11px] font-mono text-muted-foreground">{f.progress}%</span>}
                  <button onClick={() => setFiles((arr) => arr.filter((_, x) => x !== i))} className="text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {step !== "drop" && files.some((f) => f.done) && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl border border-ai/30 bg-ai/5 shadow-glass overflow-hidden">
            <div className="p-4 border-b border-ai/20 flex items-center gap-2">
              <div className="size-7 rounded-md gradient-ai grid place-items-center"><Brain className="size-3.5 text-white" /></div>
              <div className="font-display font-semibold text-sm">AI column mapper</div>
              <span className="ml-auto text-[11px] text-muted-foreground">6 columns detected · avg confidence <span className="font-mono text-foreground">91%</span></span>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                  <th className="px-4 py-2 font-medium">Source column</th>
                  <th className="px-4 py-2"></th>
                  <th className="px-4 py-2 font-medium">Mapped to</th>
                  <th className="px-4 py-2 font-medium">Confidence</th>
                </tr>
              </thead>
              <tbody>
                {SUGGESTED_COLUMNS.map((c) => (
                  <tr key={c.source} className="border-b border-border last:border-0">
                    <td className="px-4 py-2.5 font-mono text-[12.5px]">{c.source}</td>
                    <td className="px-4 py-2.5"><ArrowRight className="size-3.5 text-ai" /></td>
                    <td className="px-4 py-2.5"><span className="font-mono text-[12.5px] px-1.5 py-0.5 rounded bg-surface-2 border border-border">{c.target}</span></td>
                    <td className="px-4 py-2.5"><ConfidenceBar value={c.confidence} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-4 border-t border-border flex items-center gap-3 bg-surface-1">
              <div className="text-[12.5px] flex items-center gap-2 text-success"><Check className="size-3.5" />Validation passed · 1,840 rows · 0 errors · 12 warnings</div>
              <Button size="sm" className="ml-auto gap-2 gradient-ai text-white border-0 hover:opacity-90" onClick={() => toast.success("File staged for AR – Top 50 customers")}>
                <Sparkles className="size-3.5" />Use for reconciliation
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
