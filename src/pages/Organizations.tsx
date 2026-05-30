import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Plus, Check, Loader2, Users, ShieldCheck, Pencil, Save, HelpCircle, GitBranch, ChevronRight, ChevronDown, AlertCircle, RotateCcw, Clock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type AppRole, type KycStatus } from "@/app/AuthProvider";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useOrgMetadata, CURRENCY_LOV, APPROVAL_HIERARCHY_LOV, toDbRow, fromDbRow, type OrgExtras } from "@/lib/stores/orgMetadata";

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  kyc_status: KycStatus;
  created_at: string;
  role: AppRole;
  member_count: number;
  kyc_tax_id?: string | null;
  kyc_submitted_at?: string | null;
}

const kycTone: Record<KycStatus, string> = {
  verified: "border-success/30 bg-success/10 text-success",
  pending: "border-warning/30 bg-warning/10 text-warning",
  rejected: "border-danger/30 bg-danger/10 text-danger",
  unsubmitted: "border-border bg-surface-2 text-muted-foreground",
};

export default function Organizations() {
  const { user, profile, org: activeOrg, membership, refresh } = useAuth();
  const orgExtras = useOrgMetadata((s) => (activeOrg ? s.byOrg[activeOrg.id] : undefined));
  const setOrgExtras = useOrgMetadata((s) => s.set);
  const [rows, setRows] = useState<OrgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newParent, setNewParent] = useState<string>("none");
  const [newReconOwner, setNewReconOwner] = useState("");
  const [newTaxId, setNewTaxId] = useState("");
  const [newCurrency, setNewCurrency] = useState("USD");
  const [newApproval, setNewApproval] = useState<"single" | "two_level" | "three_level">("two_level");
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  // Inline edit state for org metadata fields
  const [editingDetails, setEditingDetails] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [draft, setDraft] = useState<OrgExtras>({});
  const collapseStorageKey = user ? `reconiq.org-tree-collapsed.${user.id}` : null;
  // Local cache hydrates instantly from localStorage; the backend then overrides
  // it once we've fetched the cross-device pref row.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    if (typeof window === "undefined" || !collapseStorageKey) return new Set();
    try {
      const raw = window.localStorage.getItem(collapseStorageKey);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? (arr as string[]) : []);
    } catch { return new Set(); }
  });
  const prefsLoadedRef = useRef(false);
  // Signature of the last value we wrote remotely — used to ignore the realtime
  // echo of our own upserts so we don't fight ourselves.
  const lastWrittenSigRef = useRef<string | null>(null);

  const sigOf = (arr: string[]) => JSON.stringify([...arr].sort());

  // Fetch cross-device pref on user change.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    prefsLoadedRef.current = false;
    (async () => {
      const { data } = await (supabase as any)
        .from("user_ui_prefs")
        .select("prefs")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const remote = (data?.prefs as { orgTreeCollapsed?: string[] } | null) ?? null;
      if (remote && Array.isArray(remote.orgTreeCollapsed)) {
        setCollapsed(new Set(remote.orgTreeCollapsed));
        lastWrittenSigRef.current = sigOf(remote.orgTreeCollapsed);
      }
      prefsLoadedRef.current = true;
    })();
    return () => { cancelled = true; };
  }, [user]);

  // "idle" → nothing in flight; "saving" → upsert pending/running; "error" → last upsert failed.
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "error">("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  // Tick every 30s so relative "Synced Xs ago" labels refresh.
  const [, setNowTick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setNowTick((t) => t + 1), 30_000);
    return () => clearInterval(i);
  }, []);
  // Reset sync UI when the signed-in user changes.
  useEffect(() => {
    setLastSyncedAt(null);
    setSyncError(null);
    setSyncStatus("idle");
  }, [user?.id]);

  // Realtime: react to changes from other tabs / devices.
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`user_ui_prefs:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_ui_prefs", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const row = (payload.new ?? payload.old) as { prefs?: { orgTreeCollapsed?: string[] } } | undefined;
          const arr = row?.prefs?.orgTreeCollapsed;
          if (!Array.isArray(arr)) return;
          const sig = sigOf(arr);
          // Even echoes count as a successful sync — refresh the timestamp.
          setLastSyncedAt(new Date());
          if (sig === lastWrittenSigRef.current) return; // echo of our own write
          lastWrittenSigRef.current = sig;
          setCollapsed(new Set(arr));
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  // Persist locally (fast cache).
  useEffect(() => {
    if (!collapseStorageKey || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(collapseStorageKey, JSON.stringify(Array.from(collapsed)));
    } catch { /* ignore quota errors */ }
  }, [collapsed, collapseStorageKey]);

  // Stable flush: writes the given array to the backend. On failure leaves
  // lastWrittenSigRef untouched so the next change (or retry) reattempts it.
  const flushPrefs = async (arr: string[], sig: string) => {
    if (!user) return;
    setSyncStatus("saving");
    try {
      const { data, error: readErr } = await (supabase as any)
        .from("user_ui_prefs")
        .select("prefs")
        .eq("user_id", user.id)
        .maybeSingle();
      if (readErr) throw readErr;
      const merged = { ...(data?.prefs ?? {}), orgTreeCollapsed: arr };
      const { error: writeErr } = await (supabase as any)
        .from("user_ui_prefs")
        .upsert({ user_id: user.id, prefs: merged }, { onConflict: "user_id" });
      if (writeErr) throw writeErr;
      lastWrittenSigRef.current = sig;
      setLastSyncedAt(new Date());
      setSyncError(null);
      setSyncStatus("idle");
    } catch (e: any) {
      setSyncError(e?.message ?? "Unknown error");
      setSyncStatus("error");
    }
  };

  // Debounced auto-flush when collapsed changes.
  useEffect(() => {
    if (!user || !prefsLoadedRef.current) return;
    const arr = Array.from(collapsed);
    const sig = sigOf(arr);
    if (sig === lastWrittenSigRef.current) return;
    const handle = setTimeout(() => { flushPrefs(arr, sig); }, 400);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collapsed, user]);

  const retrySync = () => {
    const arr = Array.from(collapsed);
    flushPrefs(arr, sigOf(arr));
  };

  const formatRelative = (d: Date) => {
    const s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (s < 10) return "just now";
    if (s < 60) return `${s}s ago`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return d.toLocaleTimeString();
  };

  const toggleCollapsed = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const canEditDetails = membership?.role === "owner" || membership?.role === "admin";

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data: memberships } = await supabase
      .from("organization_members")
      .select("role, organization_id, organizations:organization_id(id, name, slug, kyc_status, created_at)")
      .eq("user_id", user.id);

    const orgIds = ((memberships ?? []) as any[]).map((m) => m.organizations?.id).filter(Boolean);
    const taxByOrg: Record<string, string | null> = {};
    const submittedByOrg: Record<string, string> = {};
    if (orgIds.length > 0) {
      const { data: kyc } = await supabase
        .from("org_kyc_submissions")
        .select("organization_id, tax_id, created_at")
        .in("organization_id", orgIds)
        .order("created_at", { ascending: false });
      for (const row of (kyc ?? []) as any[]) {
        if (!taxByOrg[row.organization_id]) taxByOrg[row.organization_id] = row.tax_id;
        if (!submittedByOrg[row.organization_id]) submittedByOrg[row.organization_id] = row.created_at;
      }
      // Hydrate org_metadata into the zustand cache (source of truth = DB)
      const { data: meta } = await (supabase as any)
        .from("org_metadata")
        .select("*")
        .in("organization_id", orgIds);
      for (const row of (meta ?? []) as any[]) {
        useOrgMetadata.getState().set(row.organization_id, fromDbRow(row));
      }
    }

    const list: OrgRow[] = [];
    for (const m of (memberships ?? []) as any[]) {
      const o = m.organizations;
      if (!o) continue;
      const { count } = await supabase
        .from("organization_members")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", o.id);
      list.push({
        id: o.id, name: o.name, slug: o.slug, kyc_status: o.kyc_status,
        created_at: o.created_at, role: m.role, member_count: count ?? 0,
        kyc_tax_id: taxByOrg[o.id] ?? null,
        kyc_submitted_at: submittedByOrg[o.id] ?? null,
      });
      // Hydrate metadata store with KYC tax id when local is empty
      const cur = useOrgMetadata.getState().byOrg[o.id];
      if (taxByOrg[o.id] && !cur?.taxId) {
        setOrgExtras(o.id, { taxId: taxByOrg[o.id] as string });
      }
    }
    list.sort((a, b) => a.name.localeCompare(b.name));
    setRows(list);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.id, activeOrg?.id]);

  const createOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-organization", {
        body: { name: newName.trim(), set_active: true },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const created = data?.organization;
      if (created?.id) {
        const extras: OrgExtras = {
          parentEntity: newParent !== "none" ? newParent : undefined,
          reconOwner: newReconOwner.trim() || undefined,
          taxId: newTaxId.trim() || undefined,
          defaultCurrency: newCurrency,
          approvalHierarchy: newApproval,
        };
        setOrgExtras(created.id, extras);
        // Persist to DB so other members/sessions see it too
        await (supabase as any)
          .from("org_metadata")
          .upsert(toDbRow(created.id, extras), { onConflict: "organization_id" });
      }
      toast.success("Organization created", { description: created?.name });
      setNewName(""); setNewParent("none"); setNewReconOwner(""); setNewTaxId("");
      setNewCurrency("USD"); setNewApproval("two_level");
      setCreateOpen(false);
      await refresh();
      load();
    } catch (err) {
      toast.error((err as Error).message || "Failed to create organization");
    } finally {
      setCreating(false);
    }
  };

  const setActive = async (orgId: string) => {
    if (!user) return;
    setBusyId(orgId);
    try {
      const { error } = await supabase.from("profiles").update({ active_organization_id: orgId }).eq("id", user.id);
      if (error) throw error;
      toast.success("Active organization switched");
      await refresh();
      load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const saveRename = async (orgId: string) => {
    if (!editValue.trim()) return;
    setBusyId(orgId);
    try {
      const { error } = await supabase.from("organizations").update({ name: editValue.trim() }).eq("id", orgId);
      if (error) throw error;
      toast.success("Organization renamed");
      setEditName(null);
      await refresh();
      load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const startEditDetails = () => {
    setDraft(orgExtras ?? {});
    setEditingDetails(true);
  };

  // Validate the close-period end date. Returns an error string, or null when valid.
  const validateClosePeriodEnd = (v: string | undefined): string | null => {
    if (!v) return "Close period end date is required.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return "Enter a valid date (YYYY-MM-DD).";
    const d = new Date(`${v}T00:00:00`);
    if (Number.isNaN(d.getTime())) return "Enter a valid date.";
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const minDate = new Date(today); minDate.setFullYear(minDate.getFullYear() - 1);
    const maxDate = new Date(today); maxDate.setFullYear(maxDate.getFullYear() + 2);
    if (d < minDate) return "Date can't be more than 1 year in the past.";
    if (d > maxDate) return "Date can't be more than 2 years in the future.";
    return null;
  };
  const closePeriodError = validateClosePeriodEnd(draft.closePeriodEnd);

  const saveDetails = async () => {
    if (!activeOrg) return;
    if (closePeriodError) {
      toast.error(closePeriodError);
      return;
    }
    setSavingDetails(true);
    try {
      const payload = toDbRow(activeOrg.id, draft);
      const { error } = await (supabase as any)
        .from("org_metadata")
        .upsert(payload, { onConflict: "organization_id" });
      if (error) throw error;
      setOrgExtras(activeOrg.id, draft);
      toast.success("Organization details updated");
      setEditingDetails(false);
    } catch (err) {
      toast.error((err as Error).message || "Failed to save details");
    } finally {
      setSavingDetails(false);
    }
  };


  return (
    <div className="px-6 py-6 max-w-[1200px] mx-auto">
      <PageHeader
        eyebrow="Workspace"
        title="Organizations"
        description="Create, switch, and review the organizations you belong to."
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2"><Plus className="size-3.5" />New organization</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader><DialogTitle>Create a new organization</DialogTitle></DialogHeader>
              <form onSubmit={createOrg} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="org-name">Organization name</Label>
                  <Input id="org-name" autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Acme Holdings" required minLength={2} maxLength={80} />
                  <p className="text-[11px] text-muted-foreground">You'll become the owner. A unique slug is generated automatically.</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Parent entity</Label>
                    <Select value={newParent} onValueChange={setNewParent}>
                      <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— None (top-level) —</SelectItem>
                        {rows.length === 0 ? (
                          <div className="px-2 py-1.5 text-[12px] text-muted-foreground">No other organizations yet</div>
                        ) : rows.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.name} <span className="text-muted-foreground font-mono text-[11px]">/{r.slug}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Reconciliation owner</Label>
                    <Input value={newReconOwner} onChange={(e) => setNewReconOwner(e.target.value)} placeholder="e.g. Vishal Saxena" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Tax identification no.</Label>
                    <Input value={newTaxId} onChange={(e) => setNewTaxId(e.target.value)} placeholder="PAN / VAT / EIN" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Default currency</Label>
                    <Select value={newCurrency} onValueChange={setNewCurrency}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CURRENCY_LOV.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Recon approval hierarchy</Label>
                  <Select value={newApproval} onValueChange={(v) => setNewApproval(v as typeof newApproval)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {APPROVAL_HIERARCHY_LOV.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={creating} className="gap-2">
                    {creating && <Loader2 className="size-3.5 animate-spin" />} Create
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {/* Active org detail */}
      {activeOrg && (
        <div className="rounded-xl border border-border bg-card shadow-card p-5 mb-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-lg gradient-primary grid place-items-center text-primary-foreground">
                <Building2 className="size-5" />
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Active organization</div>
                {editName === activeOrg.id ? (
                  <div className="flex items-center gap-2 mt-0.5">
                    <Input value={editValue} onChange={(e) => setEditValue(e.target.value)} className="h-7 text-sm w-64" autoFocus />
                    <Button size="sm" className="h-7 gap-1" onClick={() => saveRename(activeOrg.id)} disabled={busyId === activeOrg.id}>
                      <Save className="size-3" />Save
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7" onClick={() => setEditName(null)}>Cancel</Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="font-display font-semibold text-lg">{activeOrg.name}</div>
                    {(membership?.role === "owner" || membership?.role === "admin") && (
                      <button onClick={() => { setEditName(activeOrg.id); setEditValue(activeOrg.name); }} className="text-muted-foreground hover:text-foreground">
                        <Pencil className="size-3.5" />
                      </button>
                    )}
                  </div>
                )}
                <div className="text-[12px] text-muted-foreground font-mono">/{activeOrg.slug}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {canEditDetails && !editingDetails && (
                <Button size="sm" variant="outline" className="h-7 gap-1.5" onClick={startEditDetails}>
                  <Pencil className="size-3" />Edit details
                </Button>
              )}
              {editingDetails && (
                <>
                  <Button size="sm" className="h-7 gap-1.5" onClick={saveDetails} disabled={savingDetails || !!closePeriodError}>
                    {savingDetails ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}Save
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7" onClick={() => setEditingDetails(false)} disabled={savingDetails}>Cancel</Button>
                </>
              )}
              <span className={cn("inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border text-[11px] font-medium uppercase tracking-wider", kycTone[activeOrg.kyc_status])}>
                {activeOrg.kyc_status === "pending" ? <Clock className="size-3" /> : <ShieldCheck className="size-3" />}KYC {activeOrg.kyc_status}
              </span>
              {activeOrg.kyc_status === "pending" && (
                <span className="text-[11px] text-muted-foreground">Awaiting platform review</span>
              )}
              <Popover>
                <PopoverTrigger asChild>
                  <button className="text-muted-foreground hover:text-foreground" aria-label="What is KYC?"><HelpCircle className="size-3.5" /></button>
                </PopoverTrigger>
                <PopoverContent className="w-72 text-[12.5px] leading-5">
                  <div className="font-medium mb-1">What is KYC?</div>
                  <p className="text-muted-foreground">KYC (Know-Your-Customer) verifies your organisation's legal identity. Until verified you can read data but cannot write transactions, matches or rules.</p>
                  {activeOrg.kyc_status !== "verified" && (
                    <Link to="/onboarding/kyc" className="text-primary hover:underline text-[12px] inline-block mt-2">Submit KYC →</Link>
                  )}
                </PopoverContent>
              </Popover>
            </div>
          </div>


          {/* Org tree (parent → children) */}
          <div className="font-mono text-[12px] text-muted-foreground leading-6 border-t border-border pt-3 mb-3">
            <div className="flex items-center gap-1.5 text-foreground font-sans font-medium mb-1"><GitBranch className="size-3.5" /> Organisation tree</div>
            {(() => {
              const extras = useOrgMetadata.getState().byOrg;
              const parentOf = (id: string) => extras[id]?.parentEntity;
              const childrenOf = (parentId: string | null) =>
                rows.filter((r) => {
                  const p = parentOf(r.id);
                  if (parentId === null) {
                    // root: no parent, or parent points to an unknown/non-row id
                    return !p || !rows.some((rr) => rr.id === p || rr.name === p);
                  }
                  const parentRow = rows.find((rr) => rr.id === parentId);
                  return p === parentId || (parentRow && p === parentRow.name);
                });
              const roots = childrenOf(null);
              if (roots.length === 0) return <div>No organisations.</div>;
              const renderNode = (node: typeof rows[number], depth: number, seen: Set<string>): JSX.Element | null => {
                if (seen.has(node.id)) return null;
                const nextSeen = new Set(seen); nextSeen.add(node.id);
                const kids = childrenOf(node.id).filter((k) => !nextSeen.has(k.id));
                const hasKids = kids.length > 0;
                const isCollapsed = collapsed.has(node.id);
                return (
                  <div key={node.id} style={{ paddingLeft: depth * 20 }}>
                    <div className="flex items-center gap-1">
                      {hasKids ? (
                        <button
                          type="button"
                          onClick={() => toggleCollapsed(node.id)}
                          aria-label={isCollapsed ? "Expand" : "Collapse"}
                          aria-expanded={!isCollapsed}
                          className="inline-flex items-center justify-center size-4 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {isCollapsed ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
                        </button>
                      ) : (
                        <span className="inline-block size-4" />
                      )}
                      <span className="text-foreground">{node.name}</span>
                      <span className="text-[10.5px]">/{node.slug}</span>
                      {hasKids && isCollapsed && (
                        <span className="text-[10.5px] text-muted-foreground">({kids.length})</span>
                      )}
                    </div>
                    {hasKids && !isCollapsed && kids.map((k) => renderNode(k, depth + 1, nextSeen))}
                  </div>
                );
              };
              const allIds = rows.map((r) => r.id);
              const anyExpanded = allIds.some((id) => !collapsed.has(id));
              return (
                <>
                  <div className="flex items-center gap-2 mb-1.5 font-sans">
                    <button
                      type="button"
                      onClick={() => setCollapsed(anyExpanded ? new Set(allIds) : new Set())}
                      className="text-[11px] text-primary hover:underline"
                    >
                      {anyExpanded ? "Collapse all" : "Expand all"}
                    </button>
                    {syncStatus === "saving" ? (
                      <span className="text-[10.5px] inline-flex items-center gap-1 text-muted-foreground" aria-live="polite">
                        <Loader2 className="size-3 animate-spin" /> Syncing…
                      </span>
                    ) : syncStatus === "error" ? (
                      <span className="text-[10.5px] inline-flex items-center gap-1.5 text-danger" aria-live="polite">
                        <AlertCircle className="size-3" />
                        <span title={syncError ?? undefined}>Sync failed</span>
                        <button
                          type="button"
                          onClick={retrySync}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-danger/30 bg-danger/10 hover:bg-danger/20 text-danger transition-colors"
                          title={syncError ?? "Retry sync"}
                        >
                          <RotateCcw className="size-2.5" /> Retry
                        </button>
                      </span>
                    ) : lastSyncedAt ? (
                      <span
                        className="text-[10.5px] inline-flex items-center gap-1 text-success opacity-70"
                        title={lastSyncedAt.toLocaleString()}
                        aria-live="polite"
                      >
                        <Check className="size-3" /> Synced {formatRelative(lastSyncedAt)}
                      </span>
                    ) : (
                      <span className="text-[10.5px] inline-flex items-center gap-1 text-muted-foreground">
                        Not yet synced
                      </span>
                    )}
                  </div>
                  {roots.map((r) => renderNode(r, 0, new Set()))}
                </>
              );
            })()}
          </div>


          {/* Hierarchy tree */}
          <div className="font-mono text-[12.5px] text-muted-foreground leading-6 border-t border-border pt-4">
            <div><span className="text-foreground">Organization:</span> {activeOrg.name}</div>
            <div className="pl-4">├── <span className="text-foreground">Members</span> ({rows.find((r) => r.id === activeOrg.id)?.member_count ?? "…"}) — <Link to="/team" className="text-primary hover:underline">manage</Link></div>
            <div className="pl-4">├── <span className="text-foreground">Your role:</span> {membership?.role ?? "—"}</div>
            <div className="pl-4">├── <span className="text-foreground">KYC:</span> {activeOrg.kyc_status}
              {activeOrg.kyc_status !== "verified" && <> · <Link to="/onboarding/kyc" className="text-primary hover:underline">submit</Link></>}
            </div>
            <div className="pl-4">├── <span className="text-foreground">Slug:</span> {activeOrg.slug}</div>
            {editingDetails ? (
              <div className="font-sans grid grid-cols-2 gap-3 pl-4 mt-1">
                <div className="space-y-1">
                  <Label className="text-[11px]">Parent entity</Label>
                  <Select value={draft.parentEntity ?? "none"} onValueChange={(v) => setDraft({ ...draft, parentEntity: v === "none" ? undefined : v })}>
                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— None —</SelectItem>
                      {rows.filter((r) => r.id !== activeOrg.id).map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Recon owner</Label>
                  <Input className="h-8" value={draft.reconOwner ?? ""} onChange={(e) => setDraft({ ...draft, reconOwner: e.target.value })} placeholder="e.g. Vishal Saxena" />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Tax ID</Label>
                  <Input className="h-8" value={draft.taxId ?? ""} onChange={(e) => setDraft({ ...draft, taxId: e.target.value })} placeholder="PAN / VAT / EIN" />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Default currency</Label>
                  <Select value={draft.defaultCurrency ?? ""} onValueChange={(v) => setDraft({ ...draft, defaultCurrency: v })}>
                    <SelectTrigger className="h-8"><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      {CURRENCY_LOV.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Close period end <span className="text-danger">*</span></Label>
                  <Input
                    type="date"
                    className={cn("h-8", closePeriodError && "border-danger focus-visible:ring-danger")}
                    value={draft.closePeriodEnd ?? ""}
                    min={(() => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d.toISOString().slice(0, 10); })()}
                    max={(() => { const d = new Date(); d.setFullYear(d.getFullYear() + 2); return d.toISOString().slice(0, 10); })()}
                    onChange={(e) => setDraft({ ...draft, closePeriodEnd: e.target.value || undefined })}
                    aria-invalid={!!closePeriodError}
                    aria-describedby="close-period-end-error"
                  />
                  {closePeriodError && (
                    <p id="close-period-end-error" className="text-[11px] text-danger">{closePeriodError}</p>
                  )}
                </div>
                <div className="space-y-1 col-span-2">
                  <Label className="text-[11px]">Approval hierarchy</Label>
                  <Select value={draft.approvalHierarchy ?? ""} onValueChange={(v) => setDraft({ ...draft, approvalHierarchy: v as OrgExtras["approvalHierarchy"] })}>
                    <SelectTrigger className="h-8"><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      {APPROVAL_HIERARCHY_LOV.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ) : (
              <>
                <div className="pl-4">├── <span className="text-foreground">Parent entity:</span> {orgExtras?.parentEntity ? (rows.find((r) => r.id === orgExtras.parentEntity)?.name ?? orgExtras.parentEntity) : "—"}</div>
                <div className="pl-4">├── <span className="text-foreground">Recon owner:</span> {orgExtras?.reconOwner ?? "—"}</div>
                <div className="pl-4">├── <span className="text-foreground">Tax ID:</span> {orgExtras?.taxId ?? "—"}</div>
                <div className="pl-4">├── <span className="text-foreground">Default currency:</span> {orgExtras?.defaultCurrency ?? "—"}</div>
                <div className="pl-4">├── <span className="text-foreground">Close period end:</span> {orgExtras?.closePeriodEnd ? new Date(orgExtras.closePeriodEnd).toLocaleDateString() : "—"}</div>
                <div className="pl-4">└── <span className="text-foreground">Approval hierarchy:</span> {orgExtras?.approvalHierarchy ? (APPROVAL_HIERARCHY_LOV.find((a) => a.value === orgExtras.approvalHierarchy)?.label ?? orgExtras.approvalHierarchy) : "—"}</div>
              </>
            )}

          </div>
        </div>
      )}

      {/* All orgs list */}
      <div className="rounded-xl border border-border bg-card shadow-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center gap-2">
          <Users className="size-4 text-muted-foreground" />
          <div className="font-display font-semibold text-sm">All organizations you belong to ({rows.length})</div>
        </div>
        {loading ? (
          <div className="p-8 text-center text-muted-foreground text-sm"><Loader2 className="size-4 animate-spin inline mr-2" />Loading…</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-sm">No organizations yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground bg-muted/40 border-b border-border">
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Slug</th>
                <th className="px-4 py-2.5 font-medium">Your role</th>
                <th className="px-4 py-2.5 font-medium">Members</th>
                <th className="px-4 py-2.5 font-medium">KYC</th>
                <th className="px-4 py-2.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isActive = r.id === profile?.active_organization_id;
                return (
                  <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                    <td className="px-4 py-3 font-medium">
                      <div className="flex items-center gap-2">
                        {isActive && <span className="size-1.5 rounded-full bg-success" />}
                        {r.name}
                        {isActive && <span className="text-[10px] uppercase tracking-wider text-success font-semibold">Active</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-muted-foreground">/{r.slug}</td>
                    <td className="px-4 py-3"><span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-muted border border-border">{r.role}</span></td>
                    <td className="px-4 py-3 text-[12.5px]">{r.member_count}</td>
                    <td className="px-4 py-3">
                      <TooltipProvider delayDuration={150}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className={cn("inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border cursor-help", kycTone[r.kyc_status])}>
                              {r.kyc_status === "pending" && <Clock className="size-3" />}
                              {r.kyc_status}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-xs text-xs">
                            {r.kyc_status === "pending" ? (
                              <>
                                <div className="font-medium mb-1">Awaiting review</div>
                                <p className="text-muted-foreground">Your KYC submission is in the queue for a platform admin to review. You can read data but cannot create transactions, matches or rules until it is verified.</p>
                                {r.kyc_submitted_at && <p className="mt-1 text-muted-foreground">Submitted {new Date(r.kyc_submitted_at).toLocaleString()}</p>}
                              </>
                            ) : r.kyc_status === "verified" ? "Verified by platform admin."
                              : r.kyc_status === "rejected" ? "Rejected — please resubmit from Onboarding › KYC."
                              : "Not submitted yet."}
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      {r.kyc_status === "pending" && (
                        <div className="text-[10.5px] text-muted-foreground mt-1">Awaiting platform review</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-[12px] text-success"><Check className="size-3.5" />Current</span>
                      ) : (
                        <Button size="sm" variant="outline" className="h-7" disabled={busyId === r.id} onClick={() => setActive(r.id)}>
                          {busyId === r.id ? <Loader2 className="size-3 animate-spin" /> : "Set active"}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
