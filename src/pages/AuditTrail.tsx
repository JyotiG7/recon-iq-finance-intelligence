import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, Download, Bot, User, Shield, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { useExceptions } from "@/lib/stores/exceptions";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/app/AuthProvider";
import { FieldDiffTable, type FieldChange } from "@/components/audit/FieldDiffTable";
import { useOrgMetadata, fromDbRow, toDbRow } from "@/lib/stores/orgMetadata";
import { useDemoMode } from "@/lib/useDemoMode";

const CAT_TONE: Record<string, string> = {
  match: "bg-ai/10 text-ai",
  exception: "bg-warning/10 text-warning",
  approval: "bg-success/10 text-success",
  upload: "bg-info/10 text-info",
  config: "bg-accent/10 text-accent",
  auth: "bg-muted text-muted-foreground",
};

interface AuditRow {
  id: string;
  actor: { name: string; role: string };
  action: string;
  target: string;
  category: string;
  entity?: string;
  at: string | Date;
  details?: ({ changes?: Record<string, FieldChange> } & Record<string, unknown>) | null;
  organization_id?: string;
  before?: unknown;
  after?: unknown;
}

interface AuditEventPayload {
  id: string;
  actor: string | null;
  actor_label: string | null;
  action: string;
  target: string | null;
  details: ({ changes?: Record<string, FieldChange> } & Record<string, unknown>) | null;
  created_at: string;
  organization_id: string;
}

interface OrgNameRow { id: string; name: string }

function categoryFor(action: string): string {
  if (action.startsWith("match")) return "match";
  if (action.startsWith("exception")) return "exception";
  if (action.startsWith("approval")) return "approval";
  if (action.startsWith("upload") || action.startsWith("ingest")) return "upload";
  if (action.startsWith("org_metadata") || action.startsWith("rule") || action.startsWith("organization")) return "config";
  if (action.startsWith("reconciliation")) return "match";
  return "auth";
}

export default function AuditTrail() {
  const mockAudit = useExceptions((s) => s.audit);
  const isDemo = useDemoMode();
  const { org: activeOrg, membership, isSuperAdmin } = useAuth();
  const [q, setQ] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [liveRows, setLiveRows] = useState<AuditRow[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);
  const [reverting, setReverting] = useState<string | null>(null);
  const [orgNames, setOrgNames] = useState<Record<string, string>>({});
  const setOrgExtras = useOrgMetadata((s) => s.set);

  const canRevert = isSuperAdmin || membership?.role === "owner" || membership?.role === "admin";

  const loadLive = useCallback(async () => {
    if (!activeOrg?.id) {
      setLiveRows([]);
      return;
    }
    setLoadingLive(true);
    try {
      const { data, error } = await supabase.functions.invoke("audit-events", { method: "GET" });
      if (error) throw error;
      const events = ((data as { events?: AuditEventPayload[] } | null)?.events ?? []);
      const rows: AuditRow[] = events.map((r) => ({
        id: r.id,
        actor: { name: r.actor_label ?? (r.actor ? r.actor.slice(0, 8) : "System"), role: r.actor ? "human" : "system" },
        action: r.action,
        target: r.target ?? "",
        category: categoryFor(r.action),
        at: r.created_at,
        details: r.details,
        organization_id: r.organization_id,
      }));
      setLiveRows(rows);

      // Load org names for parent_entity prettification
      const { data: orgs } = await supabase.from("organizations").select("id, name");
      const map: Record<string, string> = {};
      for (const o of (orgs ?? []) as OrgNameRow[]) map[o.id] = o.name;
      setOrgNames(map);
    } catch (err) {
      console.error("[audit] load failed", err);
      toast.error("Audit trail could not load", { description: (err as Error).message });
      setLiveRows([]);
    } finally {
      setLoadingLive(false);
    }
  }, [activeOrg?.id]);

  useEffect(() => { void loadLive(); }, [loadLive]);

  const all: AuditRow[] = useMemo(() => {
    if (liveRows.length > 0) return liveRows;
    // Only surface the seeded demo audit trail for demo accounts. Real orgs
    // with no live audit_events yet should see an empty state, not Acme rows.
    if (!isDemo) return [];
    return mockAudit.map((e) => ({
      id: e.id,
      actor: { name: e.actor.name, role: e.actor.role },
      action: e.action,
      target: e.target,
      category: e.category,
      entity: e.entity,
      at: e.at,
      before: e.before,
      after: e.after,
    }));
  }, [liveRows, mockAudit, isDemo]);

  const filtered = all.filter((e) => {
    if (!q) return true;
    const ql = q.toLowerCase();
    if (e.action.toLowerCase().includes(ql)) return true;
    if (e.target.toLowerCase().includes(ql)) return true;
    if (e.actor.name.toLowerCase().includes(ql)) return true;
    if (e.details?.changes) {
      for (const k of Object.keys(e.details.changes)) {
        if (k.toLowerCase().includes(ql)) return true;
      }
    }
    return false;
  });

  const revertOrgMetadata = async (row: AuditRow) => {
    if (!row.organization_id || !row.details?.changes) return;
    const orgId = row.organization_id;
    const ok = window.confirm("Restore these fields to their previous values? A new audit entry will be recorded.");
    if (!ok) return;
    setReverting(row.id);
    try {
      if (row.action === "org_metadata.created") {
        const { error } = await supabase.from("org_metadata").delete().eq("organization_id", orgId);
        if (error) throw error;
        useOrgMetadata.getState().remove(orgId);
      } else {
        // Build a draft from "from" values for the fields in the changeset; merge
        // with current row so untouched fields are preserved.
        const { data: cur } = await supabase.from("org_metadata").select("*").eq("organization_id", orgId).maybeSingle();
        const merged: Record<string, unknown> = { ...(cur ?? { organization_id: orgId }) };
        for (const [field, ch] of Object.entries(row.details.changes)) {
          merged[field] = ch.from ?? null;
        }
        // Use toDbRow to coerce + validate
        const extras = fromDbRow(merged as Parameters<typeof fromDbRow>[0]);
        const payload = toDbRow(orgId, extras);
        const { error } = await supabase.from("org_metadata").upsert(payload, { onConflict: "organization_id" });
        if (error) throw error;
        setOrgExtras(orgId, extras);
      }
      toast.success("Reverted · a new audit entry was recorded");
      await loadLive();
    } catch (err) {
      toast.error((err as Error).message || "Revert failed");
    } finally {
      setReverting(null);
    }
  };

  return (
    <div className="px-6 py-6 max-w-[1400px] mx-auto">
      <PageHeader
        eyebrow="Immutable · SOX-ready"
        title="Audit Trail"
        description="Every AI and human action, cryptographically chained and exportable for auditors."
        actions={<Button size="sm" variant="outline" className="gap-2" onClick={() => toast.success("Audit report exported (PDF)")}><Download className="size-3.5" />Export PDF</Button>}
      />

      <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
        <div className="p-3 border-b border-border flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search actor, action, target or field…" className="pl-8 h-8 w-72" />
          </div>
          {loadingLive && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
          <span className="ml-auto text-[11px] text-muted-foreground font-mono">{filtered.length} events</span>
        </div>

        <ul className="divide-y divide-border">
          {filtered.map((e, idx) => {
            const isOpen = expanded === e.id;
            const ActorIcon = e.actor.role === "ai" ? Bot : e.actor.role === "system" ? Shield : User;
            const hasChanges = !!e.details?.changes && Object.keys(e.details.changes).length > 0;
            const canRevertThis = canRevert && hasChanges && (e.action === "org_metadata.updated" || e.action === "org_metadata.created");
            return (
              <motion.li key={e.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(idx * 0.02, 0.4) }} className="relative">
                <button onClick={() => setExpanded(isOpen ? null : e.id)} className="w-full text-left p-4 hover:bg-surface-2/60 transition-colors flex items-center gap-3">
                  <div className={cn("size-8 rounded-md grid place-items-center shrink-0", e.actor.role === "ai" ? "gradient-ai text-primary-foreground" : "bg-surface-2 text-foreground")}>
                    <ActorIcon className="size-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-[13px]">
                      <span className="font-medium">{e.actor.name}</span>
                      <span className="text-muted-foreground">{e.action}</span>
                      <span className="font-mono text-[11.5px] text-muted-foreground truncate">{e.target}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className={cn("px-1.5 py-0.5 rounded uppercase tracking-wider font-medium", CAT_TONE[e.category] ?? CAT_TONE.auth)}>{e.category}</span>
                      {e.entity && <span>· {e.entity}</span>}
                      <span>· {fmtDateTime(typeof e.at === "string" ? e.at : e.at.toISOString())}</span>
                    </div>
                  </div>
                  <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pl-15">
                    {hasChanges ? (
                      <FieldDiffTable
                        changes={e.details!.changes!}
                        title={e.action}
                        orgNames={orgNames}
                        onRevert={canRevertThis ? () => revertOrgMetadata(e) : undefined}
                        reverting={reverting === e.id}
                      />
                    ) : (e.before || e.after) ? (
                      <div className="grid grid-cols-2 gap-3">
                        <pre className="text-[11px] font-mono p-2.5 rounded bg-surface-2 border border-border overflow-x-auto">{JSON.stringify(e.before ?? {}, null, 2)}</pre>
                        <pre className="text-[11px] font-mono p-2.5 rounded bg-success/5 border border-success/30 overflow-x-auto">{JSON.stringify(e.after ?? {}, null, 2)}</pre>
                      </div>
                    ) : e.details && Object.keys(e.details).length > 0 ? (
                      <div className="rounded-lg border border-border bg-surface-2/40 overflow-hidden">
                        <table className="w-full text-[12px]">
                          <tbody className="divide-y divide-border">
                            {Object.entries(e.details).map(([k, v]) => (
                              <tr key={k}>
                                <td className="px-3 py-2 font-mono text-muted-foreground w-1/3 align-top">{k}</td>
                                <td className="px-3 py-2 font-mono break-all">
                                  {typeof v === "object" && v !== null
                                    ? <pre className="text-[11px] whitespace-pre-wrap">{JSON.stringify(v, null, 2)}</pre>
                                    : String(v)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-[12px] text-muted-foreground">No detail captured.</div>
                    )}
                  </div>
                )}
              </motion.li>
            );
          })}
          {!loadingLive && filtered.length === 0 && (
            <li className="p-10 text-center text-sm text-muted-foreground">
              No audit events yet. Actions on reconciliations, exceptions and settings will appear here.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
