import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Shield, Building2, Users, Activity, Search, RefreshCw, AlertTriangle, FlaskConical, Play, CheckCircle2, XCircle, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/app/AuthProvider";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Navigate } from "react-router-dom";

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  kyc_status: string;
  created_at: string;
  member_count?: number;
  last_activity?: string | null;
}
interface MemberRow {
  user_id: string;
  organization_id: string;
  role: string;
  joined_at: string;
  email?: string | null;
  full_name?: string | null;
  org_name?: string;
  last_sign_in_at?: string | null;
}
interface AuditRow {
  id: string;
  organization_id: string;
  actor_label: string | null;
  action: string;
  target: string | null;
  created_at: string;
  org_name?: string;
}

export default function SuperAdmin() {
  const { isSuperAdmin, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"orgs" | "members" | "audit" | "e2e">("orgs");

  // E2E test runner state
  type Step = { name: string; status: "pass" | "fail" | "skip"; durationMs: number; message?: string };
  type RunResult = { summary: { namespace: string; total: number; passed: number; failed: number; durationMs: number }; steps: Step[] } | null;
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult>(null);
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);

  const runE2E = async () => {
    setRunning(true);
    setRunError(null);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("e2e-run", {
        body: {},
        headers: { "x-e2e-confirm": "destructive" },
      });
      if (error) throw error;
      setResult(data as RunResult);
      setLastRunAt(new Date().toISOString());
    } catch (e: any) {
      setRunError(e?.message ?? String(e));
    } finally {
      setRunning(false);
    }
  };

  const load = async () => {
    setLoading(true);
    const [{ data: orgRows }, { data: memRows }, { data: auditRows }, { data: profileRows }] = await Promise.all([
      supabase.from("organizations").select("id, name, slug, kyc_status, created_at").order("created_at", { ascending: false }),
      supabase.from("organization_members").select("user_id, organization_id, role, joined_at").order("joined_at", { ascending: false }),
      supabase.from("audit_events").select("id, organization_id, actor_label, action, target, created_at").order("created_at", { ascending: false }).limit(500),
      supabase.from("profiles").select("id, full_name, email"),
    ]);

    const profiles = new Map((profileRows || []).map((p: any) => [p.id, p]));
    const orgMap = new Map((orgRows || []).map((o: any) => [o.id, o]));

    const enrichedMembers: MemberRow[] = (memRows || []).map((m: any) => ({
      ...m,
      email: profiles.get(m.user_id)?.email ?? null,
      full_name: profiles.get(m.user_id)?.full_name ?? null,
      org_name: orgMap.get(m.organization_id)?.name ?? "—",
    }));

    const enrichedAudit: AuditRow[] = (auditRows || []).map((a: any) => ({
      ...a,
      org_name: orgMap.get(a.organization_id)?.name ?? "—",
    }));

    const memberCounts = new Map<string, number>();
    const lastActivity = new Map<string, string>();
    enrichedMembers.forEach((m) => memberCounts.set(m.organization_id, (memberCounts.get(m.organization_id) || 0) + 1));
    enrichedAudit.forEach((a) => {
      const prev = lastActivity.get(a.organization_id);
      if (!prev || prev < a.created_at) lastActivity.set(a.organization_id, a.created_at);
    });

    const enrichedOrgs: OrgRow[] = (orgRows || []).map((o: any) => ({
      ...o,
      member_count: memberCounts.get(o.id) || 0,
      last_activity: lastActivity.get(o.id) || null,
    }));

    setOrgs(enrichedOrgs);
    setMembers(enrichedMembers);
    setAudit(enrichedAudit);
    setLoading(false);
  };

  useEffect(() => {
    if (isSuperAdmin) load();
  }, [isSuperAdmin]);

  const filteredOrgs = useMemo(
    () => orgs.filter((o) => !q || o.name.toLowerCase().includes(q.toLowerCase()) || o.slug.toLowerCase().includes(q.toLowerCase())),
    [orgs, q],
  );
  const filteredMembers = useMemo(
    () =>
      members.filter(
        (m) =>
          !q ||
          (m.email || "").toLowerCase().includes(q.toLowerCase()) ||
          (m.full_name || "").toLowerCase().includes(q.toLowerCase()) ||
          (m.org_name || "").toLowerCase().includes(q.toLowerCase()),
      ),
    [members, q],
  );
  const filteredAudit = useMemo(
    () =>
      audit.filter(
        (a) =>
          !q ||
          a.action.toLowerCase().includes(q.toLowerCase()) ||
          (a.target || "").toLowerCase().includes(q.toLowerCase()) ||
          (a.actor_label || "").toLowerCase().includes(q.toLowerCase()) ||
          (a.org_name || "").toLowerCase().includes(q.toLowerCase()),
      ),
    [audit, q],
  );

  if (authLoading) return <div className="px-6 py-10 text-sm text-muted-foreground">Loading…</div>;
  if (!isSuperAdmin) return <Navigate to="/workspace" replace />;

  const totals = {
    orgs: orgs.length,
    members: members.length,
    audit: audit.length,
    pendingKyc: orgs.filter((o) => o.kyc_status === "pending").length,
  };

  return (
    <div className="px-6 py-6 max-w-[1400px] mx-auto">
      <PageHeader
        eyebrow="Platform · super admin"
        title="Super Admin Console"
        description="Cross-tenant oversight: organizations, members, sessions, and audit activity."
        actions={
          <Button size="sm" variant="outline" className="gap-2" onClick={load} disabled={loading}>
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} /> Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <Stat icon={Building2} label="Organizations" value={totals.orgs} tone="text-info" />
        <Stat icon={Users} label="Total members" value={totals.members} tone="text-ai" />
        <Stat icon={Activity} label="Audit events" value={totals.audit} tone="text-success" />
        <Stat icon={AlertTriangle} label="KYC pending" value={totals.pendingKyc} tone="text-warning" />
      </div>

      <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
        <div className="p-3 border-b border-border flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search orgs, members, actions…" className="pl-9 h-9 bg-background" />
          </div>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList className="mx-3 mt-3">
            <TabsTrigger value="orgs">Organizations ({filteredOrgs.length})</TabsTrigger>
            <TabsTrigger value="members">Members ({filteredMembers.length})</TabsTrigger>
            <TabsTrigger value="audit">Audit log ({filteredAudit.length})</TabsTrigger>
            <TabsTrigger value="e2e" className="gap-1.5"><FlaskConical className="size-3.5" />E2E tests</TabsTrigger>
          </TabsList>

          <TabsContent value="orgs" className="m-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/30 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <Th>Organization</Th><Th>Slug</Th><Th>KYC</Th><Th>Members</Th><Th>Last activity</Th><Th>Created</Th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrgs.map((o) => (
                    <tr key={o.id} className="border-t border-border hover:bg-muted/20">
                      <Td className="font-medium">{o.name}</Td>
                      <Td className="font-mono text-xs text-muted-foreground">{o.slug}</Td>
                      <Td><KycBadge status={o.kyc_status} /></Td>
                      <Td>{o.member_count}</Td>
                      <Td className="text-muted-foreground">{o.last_activity ? fmtDateTime(o.last_activity) : "—"}</Td>
                      <Td className="text-muted-foreground">{fmtDateTime(o.created_at)}</Td>
                    </tr>
                  ))}
                  {!filteredOrgs.length && <Empty colSpan={6} loading={loading} label="No organizations" />}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="members" className="m-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/30 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr><Th>User</Th><Th>Email</Th><Th>Organization</Th><Th>Role</Th><Th>Joined</Th></tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m) => (
                    <tr key={`${m.organization_id}-${m.user_id}`} className="border-t border-border hover:bg-muted/20">
                      <Td className="font-medium">{m.full_name || "—"}</Td>
                      <Td className="text-muted-foreground">{m.email || "—"}</Td>
                      <Td>{m.org_name}</Td>
                      <Td><Badge variant="outline" className="capitalize">{m.role}</Badge></Td>
                      <Td className="text-muted-foreground">{fmtDateTime(m.joined_at)}</Td>
                    </tr>
                  ))}
                  {!filteredMembers.length && <Empty colSpan={5} loading={loading} label="No members" />}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="audit" className="m-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/30 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr><Th>Time</Th><Th>Org</Th><Th>Actor</Th><Th>Action</Th><Th>Target</Th></tr>
                </thead>
                <tbody>
                  {filteredAudit.map((a) => (
                    <tr key={a.id} className="border-t border-border hover:bg-muted/20">
                      <Td className="text-muted-foreground whitespace-nowrap">{fmtDateTime(a.created_at)}</Td>
                      <Td>{a.org_name}</Td>
                      <Td>{a.actor_label || "—"}</Td>
                      <Td className="font-medium">{a.action}</Td>
                      <Td className="text-muted-foreground">{a.target || "—"}</Td>
                    </tr>
                  ))}
                  {!filteredAudit.length && <Empty colSpan={5} loading={loading} label="No audit events yet" />}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="e2e" className="m-0 p-4 space-y-4">
            <div className="rounded-lg border border-border bg-surface-2/40 p-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="font-medium flex items-center gap-2">
                    <FlaskConical className="size-4 text-ai" /> Edge function E2E pipeline
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 max-w-xl">
                    Runs the full backend pipeline against your active organization with a per-run namespace,
                    then cleans up. Blocked unless your org is in <code className="font-mono">E2E_ALLOWED_ORG_IDS</code>
                    or has a sandbox slug (<code className="font-mono">e2e-…</code>) and is not KYC-verified.
                    Sends <code className="font-mono">x-e2e-confirm: destructive</code> automatically; deletes are
                    org- and namespace-scoped and verified by a post-run drift check.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {lastRunAt && <span className="text-[11px] text-muted-foreground">Last run · {fmtDateTime(lastRunAt)}</span>}
                  <Button size="sm" onClick={runE2E} disabled={running} className="gap-2 gradient-ai text-white border-0">
                    {running ? <RefreshCw className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                    {running ? "Running…" : "Run tests"}
                  </Button>
                </div>
              </div>

              {runError && (
                <div className="mt-3 text-xs rounded-md border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2">
                  {runError}
                </div>
              )}

              {result && (
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
                  <SummaryCell label="Total" value={String(result.summary.total)} />
                  <SummaryCell label="Passed" value={String(result.summary.passed)} tone="text-success" />
                  <SummaryCell label="Failed" value={String(result.summary.failed)} tone={result.summary.failed > 0 ? "text-destructive" : undefined} />
                  <SummaryCell label="Duration" value={`${(result.summary.durationMs / 1000).toFixed(1)}s`} />
                </div>
              )}
              {result && (
                <div className="mt-2 text-[11px] text-muted-foreground font-mono">namespace · {result.summary.namespace}</div>
              )}
            </div>

            {result && (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr><Th>Step</Th><Th>Status</Th><Th>Duration</Th><Th>Detail</Th></tr>
                  </thead>
                  <tbody>
                    {result.steps.map((s, i) => (
                      <tr key={i} className="border-t border-border hover:bg-muted/20">
                        <Td className="font-medium">{s.name}</Td>
                        <Td>
                          {s.status === "pass" ? (
                            <span className="inline-flex items-center gap-1.5 text-success text-xs font-medium"><CheckCircle2 className="size-3.5" /> Pass</span>
                          ) : s.status === "fail" ? (
                            <span className="inline-flex items-center gap-1.5 text-destructive text-xs font-medium"><XCircle className="size-3.5" /> Fail</span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-muted-foreground text-xs font-medium"><Clock className="size-3.5" /> Skip</span>
                          )}
                        </Td>
                        <Td className="text-muted-foreground tabular-nums">{s.durationMs} ms</Td>
                        <Td className="text-muted-foreground text-xs max-w-[480px] truncate" title={s.message}>{s.message ?? "—"}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!result && !running && !runError && (
              <div className="text-xs text-muted-foreground px-1">
                No runs yet. Click <span className="font-medium text-foreground">Run tests</span> to execute the full ingest → reconcile → explain → approve → dashboard pipeline.
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: any; label: string; value: number; tone: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-border bg-surface-1 p-4 shadow-glass">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground"><Icon className={cn("size-3.5", tone)} /> {label}</div>
      <div className="text-2xl font-display font-semibold mt-1.5">{value.toLocaleString()}</div>
    </motion.div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="text-left font-medium px-4 py-2.5">{children}</th>;
}
function Td({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  return <td className={cn("px-4 py-2.5", className)} title={title}>{children}</td>;
}
function SummaryCell({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-md border border-border bg-background px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("text-lg font-display font-semibold tabular-nums mt-0.5", tone)}>{value}</div>
    </div>
  );
}
function Empty({ colSpan, loading, label }: { colSpan: number; loading: boolean; label: string }) {
  return (
    <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-muted-foreground">{loading ? "Loading…" : label}</td></tr>
  );
}
function KycBadge({ status }: { status: string }) {
  const tone = status === "verified" ? "bg-success/10 text-success" : status === "pending" ? "bg-warning/10 text-warning" : status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground";
  return <span className={cn("text-[10px] uppercase tracking-wider px-2 py-0.5 rounded font-medium", tone)}>{status}</span>;
}
