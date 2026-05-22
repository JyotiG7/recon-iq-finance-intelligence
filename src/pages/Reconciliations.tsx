import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Filter, Download, Plus, ArrowUpDown, Play } from "lucide-react";
import { toast } from "sonner";
import { AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { ReconStatusBadge } from "@/components/shared/StatusBadges";
import { reconciliations, entities } from "@/lib/mock/data";
import { fmtCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PlaybackTheater } from "@/components/recon/PlaybackTheater";
import type { ReconciliationSummary } from "@/lib/types";

export default function Reconciliations() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "in_progress" | "review" | "blocked" | "complete">("all");
  const [playbackRun, setPlaybackRun] = useState<ReconciliationSummary | null>(null);
  const navigate = useNavigate();

  const filtered = useMemo(() => reconciliations.filter((r) =>
    (status === "all" || r.status === status) &&
    (!q || r.name.toLowerCase().includes(q.toLowerCase()) || r.id.toLowerCase().includes(q.toLowerCase()))
  ), [q, status]);

  const entityName = (code: string) => entities.find((e) => e.code === code)?.name ?? code;

  return (
    <div className="px-6 py-6 max-w-[1600px] mx-auto">
      <PageHeader
        eyebrow={`${filtered.length} of ${reconciliations.length} reconciliations`}
        title="Reconciliations"
        description="Single repository of all reconciliations across periods, entities and types."
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => toast.message("Export coming soon", { description: "CSV / XLSX export is on the roadmap." })}><Download className="size-3.5" />Export</Button>
            <Button size="sm" className="gap-2" onClick={() => navigate("/workspace?tab=upload")}><Plus className="size-3.5" />New reconciliation</Button>
          </>
        }
      />

      <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
        <div className="p-3 border-b border-border flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="pl-8 h-8 w-64" />
          </div>
          <div className="flex gap-1">
            {(["all", "in_progress", "review", "blocked", "complete"] as const).map((s) => (
              <button key={s} onClick={() => setStatus(s)}
                className={cn("px-2.5 py-1 text-[11px] rounded font-medium uppercase tracking-wider",
                  status === s ? "bg-ai/10 text-ai" : "text-muted-foreground hover:bg-surface-2")}>{s.replace("_", " ")}</button>
            ))}
          </div>
          <Button variant="outline" size="sm" className="ml-auto h-8 gap-1.5"><Filter className="size-3.5" />Filter</Button>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground bg-surface-2/60 border-b border-border">
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-4 py-2.5 font-medium">Reconciliation <ArrowUpDown className="size-3 inline" /></th>
                <th className="px-4 py-2.5 font-medium">Entity</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Owner</th>
                <th className="px-4 py-2.5 font-medium text-right">Matched</th>
                <th className="px-4 py-2.5 font-medium text-right">Exceptions</th>
                <th className="px-4 py-2.5 font-medium text-right">Value</th>
                <th className="px-4 py-2.5 font-medium">SLA</th>
                <th className="px-4 py-2.5 font-medium">Last run</th>
                <th className="px-4 py-2.5 font-medium text-center">Replay</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0 hover:bg-surface-2/60 transition-colors">
                  <td className="px-4 py-3 font-mono text-[11.5px] text-muted-foreground">{r.id}</td>
                  <td className="px-4 py-3"><Link to="/engine" className="font-medium hover:text-ai">{r.name}</Link></td>
                  <td className="px-4 py-3 text-[12.5px]">{entityName(r.entity)}</td>
                  <td className="px-4 py-3"><span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-surface-2 border border-border">{r.type}</span></td>
                  <td className="px-4 py-3"><ReconStatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-[12.5px]">{r.owner}</td>
                  <td className="px-4 py-3 text-right font-mono tabular text-[12px]">{r.matched.toLocaleString()}<span className="text-muted-foreground">/{r.total.toLocaleString()}</span></td>
                  <td className={cn("px-4 py-3 text-right font-mono tabular text-[12px]", r.exceptions > 0 ? "text-warning font-semibold" : "text-muted-foreground")}>{r.exceptions || "—"}</td>
                  <td className="px-4 py-3 text-right font-mono tabular text-[12px]">{fmtCurrency(r.value, r.currency, true)}</td>
                  <td className="px-4 py-3 text-[11.5px]">
                    <span className={cn("font-mono px-1.5 py-0.5 rounded",
                      r.hoursToSla < 0 ? "bg-danger/10 text-danger" : r.hoursToSla < 12 ? "bg-warning/10 text-warning" : "text-muted-foreground")}>
                      {r.hoursToSla < 0 ? `${Math.abs(r.hoursToSla)}h late` : `${r.hoursToSla}h left`}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[11.5px] text-muted-foreground">{r.lastRun}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => setPlaybackRun(r)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-ai hover:bg-ai/10 transition-colors"
                      title="Replay this reconciliation run">
                      <Play className="size-3 fill-current" /> Playback
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {playbackRun && <PlaybackTheater run={playbackRun} onClose={() => setPlaybackRun(null)} />}
      </AnimatePresence>
    </div>
  );
}
