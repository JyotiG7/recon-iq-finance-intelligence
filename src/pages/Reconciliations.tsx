import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link, useNavigate } from "react-router-dom";
import { Search, Filter, Download, Plus, ArrowUpDown, Play, MoreHorizontal, Pencil, Trash2, CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import { AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { ReconStatusBadge } from "@/components/shared/StatusBadges";
import { entities } from "@/lib/mock/data";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { fmtCurrency } from "@/lib/format";
import { liveHoursToSla, formatLastRun } from "@/lib/recon/sla";
import { cn } from "@/lib/utils";
import { PlaybackTheater } from "@/components/recon/PlaybackTheater";
import { NewReconciliationDialog, RenameReconciliationDialog } from "@/components/recon/NewReconciliationDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { periodLOV } from "@/lib/stores/orgMetadata";
import type { ReconciliationSummary } from "@/lib/types";

import { useDemoMode } from "@/lib/useDemoMode";

export default function Reconciliations() {
  const isDemo = useDemoMode();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "in_progress" | "review" | "blocked" | "complete">("all");
  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<string>("all");
  const [playbackRun, setPlaybackRun] = useState<ReconciliationSummary | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<ReconciliationSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReconciliationSummary | null>(null);
  const navigate = useNavigate();

  const reconciliations = useReconciliations((s) => s.items);
  const remove = useReconciliations((s) => s.remove);
  const closeAndRollover = useReconciliations((s) => s.closeAndRollover);

  // Hide demo seed rows (REC-2611-### tied to ACME-* entities) from real users.
  const visibleRecs = useMemo(() => {
    if (isDemo) return reconciliations;
    return reconciliations.filter(
      (r) => !(/^REC-2611-\d+$/.test(r.id) && typeof r.entity === "string" && r.entity.startsWith("ACME-")),
    );
  }, [reconciliations, isDemo]);

  const periodOptions = useMemo(
    () => Array.from(new Set([...periodLOV(), ...visibleRecs.map((r) => r.period).filter(Boolean)])),
    [visibleRecs],
  );
  const entityOptions = useMemo(
    () => Array.from(new Set(visibleRecs.map((r) => r.entity as string).filter(Boolean))),
    [visibleRecs],
  );

  const filtered = useMemo(() => visibleRecs.filter((r) =>
    (status === "all" || r.status === status) &&
    (periodFilter === "all" || r.period === periodFilter) &&
    (entityFilter === "all" || r.entity === entityFilter) &&
    (!q || r.name.toLowerCase().includes(q.toLowerCase()) || r.id.toLowerCase().includes(q.toLowerCase()))
  ), [q, status, periodFilter, entityFilter, visibleRecs]);

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const [orgNames, setOrgNames] = useState<Record<string, string>>({});
  useEffect(() => {
    const ids = Array.from(
      new Set(
        visibleRecs
          .map((r) => r.entity as string)
          .filter((v) => typeof v === "string" && UUID_RE.test(v) && !orgNames[v]),
      ),
    );
    if (ids.length === 0) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("organizations").select("id, name").in("id", ids);
      if (cancelled || !data) return;
      setOrgNames((prev) => {
        const next = { ...prev };
        for (const o of data as { id: string; name: string }[]) next[o.id] = o.name;
        return next;
      });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleRecs]);

  const entityName = (code: string) => {
    if (UUID_RE.test(code)) return orgNames[code] ?? "—";
    return entities.find((e) => e.code === code)?.name ?? code;
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    remove(deleteTarget.id);
    if (playbackRun?.id === deleteTarget.id) setPlaybackRun(null);
    toast.success("Reconciliation deleted", { description: `${deleteTarget.id} · ${deleteTarget.name}` });
    setDeleteTarget(null);
  };

  return (
    <div className="px-6 py-6 max-w-[1600px] mx-auto">
      <PageHeader
        eyebrow={`${filtered.length} of ${visibleRecs.length} reconciliations`}
        title="Reconciliations"
        description="Single repository of all reconciliations across periods, entities and types."
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => toast.message("Export coming soon", { description: "CSV / XLSX export is on the roadmap." })}><Download className="size-3.5" />Export</Button>
            <Button size="sm" className="gap-2" onClick={() => setCreateOpen(true)}><Plus className="size-3.5" />New reconciliation</Button>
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
          <Select value={periodFilter} onValueChange={setPeriodFilter}>
            <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue placeholder="Period" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">All periods</SelectItem>
              {periodOptions.map((p) => <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={entityFilter} onValueChange={setEntityFilter}>
            <SelectTrigger className="h-8 w-[180px] text-xs"><SelectValue placeholder="Entity" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">All entities</SelectItem>
              {entityOptions.map((e) => <SelectItem key={e} value={e} className="text-xs">{entityName(e)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" className="ml-auto h-8 gap-1.5"><Filter className="size-3.5" />Filter</Button>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground bg-surface-2/60 border-b border-border">
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-4 py-2.5 font-medium">Reconciliation <ArrowUpDown className="size-3 inline" /></th>
                <th className="px-2 py-2.5 font-medium text-center w-10"></th>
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
                  <td className="px-2 py-3 text-center">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="inline-flex items-center justify-center size-7 rounded hover:bg-surface-2 text-muted-foreground" aria-label="Rename or delete reconciliation" title="Rename / Delete">
                          <MoreHorizontal className="size-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-lg">
                        {r.status === "complete" && (
                          <>
                            <DropdownMenuItem disabled className="text-[11px] uppercase tracking-wider text-muted-foreground opacity-100 focus:bg-transparent">
                              Period closed · frozen
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                          </>
                        )}
                        <DropdownMenuItem disabled={r.status === "complete"} onClick={() => setRenameTarget(r)}>
                          <Pencil className="size-3.5 mr-2" /> Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={r.status === "complete"} onClick={() => { useReconciliations.getState().select(r.id); navigate(`/workspace?tab=upload&reconId=${encodeURIComponent(r.id)}`); }}>
                          <Plus className="size-3.5 mr-2" /> Upload data
                        </DropdownMenuItem>
                        {(r.matched > 0 || r.status === "in_progress" || r.status === "review" || r.status === "complete") && (
                          <DropdownMenuItem disabled={r.status === "complete"} onClick={() => {
                            const next = closeAndRollover(r.id);
                            if (next) {
                              toast.success(`Period closed · rolled into ${next.period}`, { description: `New: ${next.id}` });
                            }
                          }}>
                            <CalendarCheck className="size-3.5 mr-2" /> Close & roll over
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem disabled={r.status === "complete"} onClick={() => setDeleteTarget(r)} className="text-danger focus:text-danger">
                          <Trash2 className="size-3.5 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                  <td className="px-4 py-3 text-[12.5px]">{entityName(r.entity)}</td>
                  <td className="px-4 py-3"><span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-surface-2 border border-border">{r.type}</span></td>
                  <td className="px-4 py-3"><ReconStatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-[12.5px]">{r.owner}</td>
                  <td className="px-4 py-3 text-right font-mono tabular text-[12px]">{r.matched.toLocaleString()}<span className="text-muted-foreground">/{r.total.toLocaleString()}</span></td>
                  <td className={cn("px-4 py-3 text-right font-mono tabular text-[12px]", r.exceptions > 0 ? "text-warning font-semibold" : "text-muted-foreground")}>{r.exceptions || "—"}</td>
                  <td className="px-4 py-3 text-right font-mono tabular text-[12px]">{fmtCurrency(r.value, r.currency, true)}</td>
                  <td className="px-4 py-3 text-[11.5px]">
                    {(() => {
                      const hrs = liveHoursToSla(r);
                      return (
                        <span className={cn("font-mono px-1.5 py-0.5 rounded",
                          hrs < 0 ? "bg-danger/10 text-danger" : hrs < 12 ? "bg-warning/10 text-warning" : "text-muted-foreground")}>
                          {hrs < 0 ? `${Math.abs(hrs)}h late` : `${hrs}h left`}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3 text-[11.5px] text-muted-foreground">{formatLastRun(r)}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => setPlaybackRun(r)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-ai hover:bg-ai/10 transition-colors"
                      title="Replay this reconciliation run">
                      <Play className="size-3 fill-current" /> Playback
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={13} className="px-4 py-12 text-center text-sm text-muted-foreground">
                  {visibleRecs.length === 0
                    ? "No reconciliations yet. Click \u201CNew reconciliation\u201D to create your first."
                    : "No reconciliations match your filters."}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {playbackRun && <PlaybackTheater run={playbackRun} onClose={() => setPlaybackRun(null)} />}
      </AnimatePresence>

      <NewReconciliationDialog open={createOpen} onOpenChange={setCreateOpen} />
      <RenameReconciliationDialog
        open={!!renameTarget}
        onOpenChange={(o) => !o && setRenameTarget(null)}
        reconId={renameTarget?.id ?? null}
        currentName={renameTarget?.name ?? ""}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">Delete reconciliation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <span className="font-medium text-foreground">{deleteTarget?.name}</span> ({deleteTarget?.id}). This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-danger text-danger-foreground hover:bg-danger/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
