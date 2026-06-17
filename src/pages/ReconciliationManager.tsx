import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Plus, Trash2, Pencil, Upload, Play, FolderKanban, CheckCircle2, PanelLeftClose, PanelLeftOpen, Settings2, CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { ReconStatusBadge } from "@/components/shared/StatusBadges";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useActiveUploadSlot } from "@/lib/stores/upload";
import { useEngineStats } from "@/lib/stores/engineStats";
import { entities } from "@/lib/mock/data";
import { fmtCurrency } from "@/lib/format";
import { liveHoursToSla, formatLastRun } from "@/lib/recon/sla";
import { resolveCurrency } from "@/lib/recon/currency";
import { cn } from "@/lib/utils";
import { NewReconciliationDialog, RenameReconciliationDialog, EditReconciliationDialog } from "@/components/recon/NewReconciliationDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/app/AuthProvider";
import { useOrgMetadata, periodLOV } from "@/lib/stores/orgMetadata";
import { useRole, roleMeta } from "@/lib/stores/role";
import { isApprover } from "@/lib/stores/approvals";
import { ShieldCheck, Lock } from "lucide-react";
import type { ReconciliationSummary } from "@/lib/types";

import { useDemoMode } from "@/lib/useDemoMode";

export default function ReconciliationManager() {
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const allItems = useReconciliations((s) => s.items);
  const items = useMemo(() => {
    if (isDemo) return allItems;
    return allItems.filter(
      (r) => !(/^REC-2611-\d+$/.test(r.id) && typeof r.entity === "string" && r.entity.startsWith("ACME-")),
    );
  }, [allItems, isDemo]);
  const selectedId = useReconciliations((s) => s.selectedId);
  const select = useReconciliations((s) => s.select);
  const remove = useReconciliations((s) => s.remove);
  const detailFullWidth = useReconciliations((s) => s.detailFullWidth);
  const setDetailFullWidth = useReconciliations((s) => s.setDetailFullWidth);
  const { user, org: activeOrg } = useAuth();
  const orgExtras = useOrgMetadata((s) => (activeOrg ? s.byOrg[activeOrg.id] : undefined));

  const [q, setQ] = useState("");
  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<ReconciliationSummary | null>(null);
  const [editTarget, setEditTarget] = useState<ReconciliationSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReconciliationSummary | null>(null);
  const [rolloverTarget, setRolloverTarget] = useState<ReconciliationSummary | null>(null);
  const [rollingOver, setRollingOver] = useState(false);
  const closeAndRollover = useReconciliations((s) => s.closeAndRollover);
  const updateRecon = useReconciliations((s) => s.update);
  const role = useRole((s) => s.role);
  const roleLabel = roleMeta(role).label;
  const approverOK = isApprover(role);

  // Resolve org UUIDs → org names so entity codes that are actually org ids show readable labels.
  const [userOrgs, setUserOrgs] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user) return;
      const { data } = await supabase
        .from("organization_members")
        .select("organizations:organization_id(id, name)")
        .eq("user_id", user.id);
      if (cancelled) return;
      setUserOrgs((data ?? []).map((m: any) => m.organizations).filter(Boolean));
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // Build period and entity option lists from items + LOVs.
  const periodOptions = useMemo(() => {
    const set = new Set<string>([...periodLOV(), ...items.map((r) => r.period).filter(Boolean)]);
    return Array.from(set);
  }, [items]);
  const entityOptions = useMemo(() => {
    const set = new Set<string>(items.map((r) => r.entity as string).filter(Boolean));
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(
    () =>
      items.filter(
        (r) =>
          (periodFilter === "all" || r.period === periodFilter) &&
          (entityFilter === "all" || r.entity === entityFilter) &&
          (!q ||
            r.name.toLowerCase().includes(q.toLowerCase()) ||
            r.id.toLowerCase().includes(q.toLowerCase())),
      ),
    [items, q, periodFilter, entityFilter],
  );

  const selected = useMemo(() => items.find((r) => r.id === selectedId) ?? null, [items, selectedId]);

  // Auto-select first filtered item if nothing selected or selection out of scope.
  useEffect(() => {
    if (filtered.length === 0) return;
    if (!selected || !filtered.some((r) => r.id === selected.id)) {
      select(filtered[0].id);
    }
  }, [filtered, selected, select]);

  const entityName = (code: string) => {
    const demo = entities.find((e) => e.code === code);
    if (demo) return demo.name;
    const org = userOrgs.find((o) => o.id === code);
    if (org) return org.name;
    return code;
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    remove(deleteTarget.id);
    toast.success("Reconciliation deleted", { description: `${deleteTarget.id} · ${deleteTarget.name}` });
    setDeleteTarget(null);
  };

  const addData = () => {
    if (!selected) return;
    navigate(`/workspace?tab=upload&reconId=${encodeURIComponent(selected.id)}`);
  };

  return (
    <div className="px-6 py-6 max-w-[1600px] mx-auto">
      <PageHeader
        eyebrow="Reconciliation Manager"
        title="Manage reconciliations"
        description="Create, select, rename or delete reconciliations. Pick one to add data and process."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="gap-2" onClick={() => setDetailFullWidth(!detailFullWidth)}>
              {detailFullWidth ? <PanelLeftOpen className="size-3.5" /> : <PanelLeftClose className="size-3.5" />}
              {detailFullWidth ? "Show list" : "Hide list"}
            </Button>
            <Button size="sm" className="gap-2" onClick={() => setCreateOpen(true)}>
              <Plus className="size-3.5" /> New reconciliation
            </Button>
          </div>
        }
      />

      <div className={cn("grid grid-cols-1 gap-4", detailFullWidth ? "" : "lg:grid-cols-[360px_1fr]")}>
        {/* LEFT: list */}
        {!detailFullWidth && (
        <div className="rounded-xl border border-border bg-surface-1 shadow-card overflow-hidden flex flex-col max-h-[calc(100vh-220px)]">
          <div className="p-3 border-b border-border space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or ID…" className="pl-8 h-9" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={periodFilter} onValueChange={setPeriodFilter}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">All periods</SelectItem>
                  {periodOptions.map((p) => (
                    <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={entityFilter} onValueChange={setEntityFilter}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Entity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">All entities</SelectItem>
                  {entityOptions.map((e) => (
                    <SelectItem key={e} value={e} className="text-xs">{entityName(e)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <ul className="overflow-y-auto scrollbar-thin divide-y divide-border">
            {filtered.map((r) => {
              const active = r.id === selectedId;
              return (
                <li key={r.id}>
                  <button
                    onClick={() => select(r.id)}
                    className={cn(
                      "w-full text-left px-3 py-2.5 flex items-start gap-2 transition-colors",
                      active ? "bg-ai/10" : "hover:bg-surface-2",
                    )}
                  >
                    {active ? (
                      <CheckCircle2 className="size-4 text-ai shrink-0 mt-0.5" />
                    ) : (
                      <FolderKanban className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={cn("text-sm truncate", active ? "font-semibold text-foreground" : "font-medium")}>{r.name}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="font-mono text-[10.5px] text-muted-foreground">{r.id}</span>
                        <span className="text-[10.5px] text-muted-foreground">· {r.type}</span>
                        <span className="text-[10.5px] text-muted-foreground">· {entityName(r.entity)}</span>
                        <span className="text-[10.5px] text-muted-foreground">· {r.period}</span>
                        <span className="text-[10.5px] text-muted-foreground">· SLA {liveHoursToSla(r)}h</span>
                        <span className="text-[10.5px] text-muted-foreground">· {formatLastRun(r)}</span>
                      </div>
                    </div>
                    <ReconStatusBadge status={r.status} />
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                No reconciliations. Click <span className="font-medium text-foreground">New reconciliation</span> to create one.
              </li>
            )}
          </ul>
        </div>
        )}

        {/* RIGHT: detail */}
        <div className="rounded-xl border border-border bg-surface-1 shadow-card overflow-hidden">
          {!selected ? (
            <div className="p-12 text-center text-muted-foreground">
              <FolderKanban className="size-10 mx-auto mb-3 opacity-50" />
              <p className="text-sm">Select a reconciliation from the list, or create a new one.</p>
            </div>
          ) : (
            <div className="p-5 space-y-5">
              {selected.status === "complete" && (
                <div className="rounded-lg border border-warning/30 bg-warning/10 text-warning px-3 py-2 text-[12px] flex items-center gap-2">
                  <Lock className="size-3.5" />
                  <span><span className="font-semibold">Period closed.</span> This reconciliation is frozen — uploads, edits, runs and deletion are disabled. Use the rollover to start the next period.</span>
                </div>
              )}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                    <span>{selected.id}</span>
                    <span>·</span>
                    <Select
                      value={selected.period}
                      disabled={selected.status === "complete"}
                      onValueChange={(v) => {
                        updateRecon(selected.id, { period: v });
                        toast.success(`Period updated · ${v}`);
                      }}
                    >
                      <SelectTrigger className="h-6 px-2 py-0 text-[11px] uppercase tracking-wider w-auto gap-1 border-border bg-surface-2/60">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from(new Set([selected.period, ...periodLOV()])).map((p) => (
                          <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <h2 className="font-display text-2xl font-semibold mt-0.5 truncate">{selected.name}</h2>
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <ReconStatusBadge status={selected.status} />
                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-surface-2 border border-border">{selected.type}</span>
                    <span className="text-[11px] text-muted-foreground">{entityName(selected.entity)} · <ReconCurrencyLabel selected={selected} fallbackCurrency={orgExtras?.defaultCurrency} /></span>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0 flex-wrap">
                  <Button variant="outline" size="sm" className="gap-1.5" disabled={selected.status === "complete"} onClick={() => setEditTarget(selected)}>
                    <Settings2 className="size-3.5" /> Edit details
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5" disabled={selected.status === "complete"} onClick={() => setRenameTarget(selected)}>
                    <Pencil className="size-3.5" /> Rename
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5 text-danger hover:text-danger" disabled={selected.status === "complete"} onClick={() => setDeleteTarget(selected)}>
                    <Trash2 className="size-3.5" /> Delete
                  </Button>
                </div>
              </div>

              <DetailStats selected={selected} fallbackCurrency={orgExtras?.defaultCurrency} />

              <StagedSources reconId={selected.id} />

              <div className={cn(
                "rounded-lg border border-dashed border-border bg-surface-2/40 p-5",
                selected.status === "complete" && "opacity-60",
              )}>
                <div className="flex items-start gap-3">
                  <Upload className="size-5 text-ai mt-0.5" />
                  <div className="flex-1">
                    <div className="font-medium">Add data to process</div>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Upload your ledger and bank/statement files for <span className="text-foreground font-medium">{selected.name}</span>. We'll auto-map columns and run the matching engine.
                    </p>
                  </div>
                  <Button className="gap-1.5" disabled={selected.status === "complete"} onClick={addData}>
                    <Upload className="size-3.5" /> Add data
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate(`/engine?reconId=${encodeURIComponent(selected.id)}`)}>
                  <Play className="size-3.5" /> Open in engine
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={selected.status === "complete"}
                  onClick={() => setRolloverTarget(selected)}
                >
                  <CalendarCheck className="size-3.5" />
                  {selected.status === "complete" ? "Closed" : "Close & roll over"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => navigate("/reconciliations")}>
                  See all in table view
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <NewReconciliationDialog open={createOpen} onOpenChange={setCreateOpen} />
      <RenameReconciliationDialog
        open={!!renameTarget}
        onOpenChange={(o) => !o && setRenameTarget(null)}
        reconId={renameTarget?.id ?? null}
        currentName={renameTarget?.name ?? ""}
      />
      <EditReconciliationDialog
        open={!!editTarget}
        onOpenChange={(o) => !o && setEditTarget(null)}
        recon={editTarget}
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

      <AlertDialog open={!!rolloverTarget} onOpenChange={(o) => { if (!o && !rollingOver) setRolloverTarget(null); }}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display flex items-center gap-2">
              <ShieldCheck className="size-4 text-ai" /> Close &amp; roll over this period?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                {rolloverTarget ? (
                  <div>
                    Mark <span className="font-semibold text-foreground">{rolloverTarget.id} · {rolloverTarget.name}</span>{" "}
                    ({rolloverTarget.period}) as <span className="font-semibold text-foreground">complete</span> and open
                    a new reconciliation for the next period (named{" "}
                    <span className="font-mono text-foreground">… — {nextPeriodLabel(rolloverTarget.period)}</span>).
                    {rolloverTarget.exceptions > 0 && (
                      <> {rolloverTarget.exceptions} open exception(s) will carry over.</>
                    )}
                  </div>
                ) : <span>This action cannot be undone.</span>}
                <div className={cn(
                  "rounded-md border px-3 py-2 text-[12px] flex items-start gap-2",
                  approverOK
                    ? "border-success/30 bg-success/10 text-success"
                    : "border-warning/30 bg-warning/10 text-warning",
                )}>
                  <ShieldCheck className="size-3.5 mt-0.5 shrink-0" />
                  <span>
                    {approverOK
                      ? <>Acting as <span className="font-semibold">{roleLabel}</span> — you are authorised to approve this rollover.</>
                      : <>Acting as <span className="font-semibold">{roleLabel}</span>. Only <span className="font-semibold">Controller</span> or <span className="font-semibold">CFO</span> can approve a rollover. Switch role to proceed.</>}
                  </span>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={rollingOver}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={rollingOver || !rolloverTarget || !approverOK}
              onClick={async (e) => {
                e.preventDefault();
                if (!rolloverTarget) return;
                if (!approverOK) {
                  toast.error("Approval required", { description: "Only Controller or CFO can approve rollover." });
                  return;
                }
                setRollingOver(true);
                try {
                  const next = closeAndRollover(rolloverTarget.id);
                  if (!next) throw new Error("Roll-over failed");
                  toast.success(`Period closed · approved by ${roleLabel}`, {
                    description: `${rolloverTarget.id} → ${next.id} (${next.period})`,
                  });
                  select(next.id);
                  setRolloverTarget(null);
                } catch (err) {
                  toast.error("Could not close & roll over", {
                    description: err instanceof Error ? err.message : "Please try again.",
                  });
                } finally {
                  setRollingOver(false);
                }
              }}
            >
              {rollingOver ? "Closing…" : approverOK ? "Approve & roll over" : "Approval required"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>

  );
}

function nextPeriodLabel(period: string): string {
  const d = new Date(`${period} 01`);
  if (Number.isNaN(d.getTime())) return period;
  d.setMonth(d.getMonth() + 1);
  return d.toLocaleString("en-US", { month: "short", year: "numeric" });
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "warning" }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 p-3">
      <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">{label}</div>
      <div className={cn("font-mono text-sm mt-1", tone === "warning" && "text-warning font-semibold")}>{value}</div>
    </div>
  );
}

function StagedSources({ reconId }: { reconId: string }) {
  const { sourceA, sourceB } = useActiveUploadSlot(reconId);
  const Pill = ({ side, name }: { side: "A" | "B"; name?: string }) => (
    <div className={cn(
      "flex-1 rounded-lg border px-3 py-2 text-[12.5px] flex items-center gap-2",
      name ? "border-success/30 bg-success/5" : "border-dashed border-border bg-surface-2/40 text-muted-foreground",
    )}>
      <span className="text-[10.5px] uppercase tracking-wider font-medium">Source {side}</span>
      <span className="truncate">{name ?? "not staged"}</span>
      {name && <CheckCircle2 className="size-3.5 text-success ml-auto shrink-0" />}
    </div>
  );
  return (
    <div className="flex gap-2">
      <Pill side="A" name={sourceA?.name} />
      <Pill side="B" name={sourceB?.name} />
    </div>
  );
}

function DetailStats({ selected, fallbackCurrency }: { selected: ReconciliationSummary; fallbackCurrency?: string }) {
  const { sourceA, sourceB } = useActiveUploadSlot(selected.id);
  const carried = useEngineStats((s) => s.carriedByRecon[selected.id]);
  const carriedCount = (carried?.a.length ?? 0) + (carried?.b.length ?? 0);
  const stagedSum =
    (sourceA?.stats.sumAmount ? Math.abs(sourceA.stats.sumAmount) : 0) +
    (sourceB?.stats.sumAmount ? Math.abs(sourceB.stats.sumAmount) : 0);
  const effectiveValue = selected.value || stagedSum;
  const currency = resolveCurrency({
    sourceA,
    sourceB,
    orgDefault: fallbackCurrency,
    reconDefault: selected.currency,
    fallback: "USD",
  });
  const stagedTotal = (sourceA?.rows.length ?? 0) + (sourceB?.rows.length ?? 0);
  const effectiveTotal = Math.max(selected.total || 0, stagedTotal + carriedCount, carriedCount);
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Stat label="Owner" value={selected.owner} />
      <Stat label="Matched" value={`${selected.matched.toLocaleString()} / ${effectiveTotal.toLocaleString()}`} />
      <Stat label="Exceptions" value={selected.exceptions ? String(selected.exceptions) : "—"} tone={selected.exceptions > 0 ? "warning" : undefined} />
      <Stat label="Value" value={effectiveValue > 0 ? fmtCurrency(effectiveValue, currency, true) : "—"} />
    </div>
  );
}

function ReconCurrencyLabel({ selected, fallbackCurrency }: { selected: ReconciliationSummary; fallbackCurrency?: string }) {
  const { sourceA, sourceB } = useActiveUploadSlot(selected.id);
  return <>{resolveCurrency({ sourceA, sourceB, orgDefault: fallbackCurrency, reconDefault: selected.currency })}</>;
}
