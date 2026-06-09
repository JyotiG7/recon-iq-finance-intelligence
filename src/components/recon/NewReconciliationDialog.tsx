import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { entities, reconciliations as seedRecons } from "@/lib/mock/data";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useOrgMetadata, CURRENCY_LOV, APPROVAL_HIERARCHY_LOV, periodLOV, currentMonthPeriod } from "@/lib/stores/orgMetadata";
import { useAuth } from "@/app/AuthProvider";
import { useDemoMode } from "@/lib/useDemoMode";
import { supabase } from "@/integrations/supabase/client";
import type { EntityCode, ReconType, ReconciliationSummary } from "@/lib/types";

const TYPES: ReconType[] = ["AR", "AP", "Bank", "Intercompany"];

interface FormState {
  name: string;
  entity: string;
  type: ReconType;
  period: string;
  owner: string;
  currency: string;
  slaHours: number;
  approval: "single" | "two_level" | "three_level";
}

function useReconFormHelpers(open: boolean) {
  const items = useReconciliations((s) => s.items);
  const { user, profile, org: activeOrg } = useAuth();
  const isDemo = useDemoMode();
  const orgExtras = useOrgMetadata((s) => (activeOrg ? s.byOrg[activeOrg.id] : undefined));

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
      const list = (data ?? [])
        .map((m: any) => m.organizations)
        .filter(Boolean)
        .map((o: any) => ({ id: o.id, name: o.name }));
      setUserOrgs(list);
    })();
    return () => { cancelled = true; };
  }, [user?.id, open]);

  const ownerOptions = useMemo(() => {
    const s = new Set<string>();
    if (isDemo) {
      entities.forEach((e) => s.add(e.owner));
      seedRecons.forEach((r) => s.add(r.owner));
    }
    items.forEach((r) => r.owner && s.add(r.owner));
    if (orgExtras?.reconOwner) s.add(orgExtras.reconOwner);
    if (!isDemo && profile?.full_name) s.add(profile.full_name);
    return Array.from(s).sort();
  }, [items, orgExtras, isDemo, profile?.full_name]);

  const periods = useMemo(() => periodLOV(), []);
  return { userOrgs, ownerOptions, periods, orgExtras, activeOrg, isDemo };
}

function ReconFormFields({
  state, setState, userOrgs, ownerOptions, periods, isDemo,
}: {
  state: FormState;
  setState: (patch: Partial<FormState>) => void;
  userOrgs: { id: string; name: string }[];
  ownerOptions: string[];
  periods: string[];
  isDemo: boolean;
}) {
  return (
    <div className="grid gap-4 py-2 max-h-[60vh] overflow-y-auto pr-1">
      <div className="grid gap-1.5">
        <Label htmlFor="recon-name">Name</Label>
        <Input id="recon-name" autoFocus value={state.name} onChange={(e) => setState({ name: e.target.value })} placeholder="e.g. AR – Top 50 customers" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label>Entity / Organisation</Label>
          <Select value={state.entity} onValueChange={(v) => setState({ entity: v })}>
            <SelectTrigger><SelectValue placeholder={userOrgs.length === 0 && !isDemo ? "No organisations" : "Select…"} /></SelectTrigger>
            <SelectContent>
              {userOrgs.length > 0 && (
                <>
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">Your organisations</div>
                  {userOrgs.map((o) => (
                    <SelectItem key={o.id} value={o.name}>🏢 {o.name}</SelectItem>
                  ))}
                  {isDemo && <div className="my-1 border-t border-border" />}
                </>
              )}

              {isDemo && (
                <>
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">Demo entities</div>
                  {entities.map((e) => (
                    <SelectItem key={e.code} value={e.code}>{e.flag} {e.name}</SelectItem>
                  ))}
                </>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label>Type</Label>
          <Select value={state.type} onValueChange={(v) => setState({ type: v as ReconType })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="grid gap-1.5">
          <Label>Period</Label>
          <Select value={state.period} onValueChange={(v) => setState({ period: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {periods.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label>Owner</Label>
          <Select value={state.owner} onValueChange={(v) => setState({ owner: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {ownerOptions.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label>Currency</Label>
          <Select value={state.currency} onValueChange={(v) => setState({ currency: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {CURRENCY_LOV.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label>SLA (hours)</Label>
          <Input type="number" min={1} max={720} value={state.slaHours}
            onChange={(e) => setState({ slaHours: Math.max(1, Number(e.target.value) || 1) })} />
        </div>
        <div className="grid gap-1.5">
          <Label>Recon approval hierarchy</Label>
          <Select value={state.approval} onValueChange={(v) => setState({ approval: v as FormState["approval"] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {APPROVAL_HIERARCHY_LOV.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}

export function NewReconciliationDialog({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const create = useReconciliations((s) => s.create);
  const select = useReconciliations((s) => s.select);
  const { userOrgs, ownerOptions, periods, orgExtras, activeOrg, isDemo } = useReconFormHelpers(open);

  const defaultEntity = () => (isDemo ? entities[0].code : activeOrg?.name ?? userOrgs[0]?.name ?? "");
  const defaultOwner = () => ownerOptions[0] ?? (isDemo ? entities[0].owner : "");
  const defaultCurrency = () => orgExtras?.defaultCurrency ?? (isDemo ? entities[0].currency : "USD");
  // Default new reconciliations to the org's configured close period (top bar)
  // so a May close creates REC-2605-### rather than the current calendar month.
  const defaultPeriod = (): string => {
    const iso = orgExtras?.closePeriodEnd;
    if (iso) {
      const d = new Date(`${iso}T00:00:00`);
      if (!Number.isNaN(d.getTime())) return d.toLocaleString("en-US", { month: "short", year: "numeric" });
    }
    return currentMonthPeriod();
  };

  const [state, setStateRaw] = useState<FormState>({
    name: "",
    entity: defaultEntity(),
    type: "AR",
    period: defaultPeriod(),
    owner: defaultOwner(),
    currency: defaultCurrency(),
    slaHours: 36,
    approval: orgExtras?.approvalHierarchy ?? "two_level",
  });
  const setState = (patch: Partial<FormState>) => setStateRaw((s) => ({ ...s, ...patch }));

  // Update derived defaults when entity changes (demo entities only)
  useEffect(() => {
    if (!isDemo) return;
    const e = entities.find((x) => x.code === state.entity);
    if (e) setStateRaw((s) => ({ ...s, owner: e.owner, currency: s.currency || e.currency }));
  }, [state.entity, isDemo]);

  useEffect(() => {
    if (open) {
      setStateRaw({
        name: "",
        entity: defaultEntity(),
        type: "AR",
        period: defaultPeriod(),
        owner: defaultOwner(),
        currency: defaultCurrency(),
        slaHours: 36,
        approval: orgExtras?.approvalHierarchy ?? "two_level",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, orgExtras?.approvalHierarchy, orgExtras?.defaultCurrency, orgExtras?.closePeriodEnd, activeOrg?.id, isDemo, userOrgs.length]);

  const submit = (thenUpload: boolean) => {
    if (!state.name.trim()) { toast.error("Please enter a name"); return; }
    if (!state.entity) { toast.error("Please select an entity / organisation"); return; }
    // currency precedence: explicit → org default → entity default
    const entityDef = entities.find((x) => x.code === state.entity)?.currency;
    const currency = state.currency || orgExtras?.defaultCurrency || entityDef || "USD";
    const item = create({
      name: state.name,
      entity: state.entity as EntityCode,
      type: state.type,
      period: state.period,
      owner: state.owner,
      currency,
      slaHours: state.slaHours,
      approvalHierarchy: state.approval,
      parentEntity: orgExtras?.parentEntity,
      taxId: orgExtras?.taxId,
    });
    select(item.id);
    toast.success("Reconciliation created", { description: `${item.id} · ${item.name}` });
    onOpenChange(false);
    if (thenUpload) navigate(`/workspace?tab=upload&reconId=${encodeURIComponent(item.id)}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display">New reconciliation</DialogTitle>
          <DialogDescription>Name and scope this reconciliation. You can upload data next.</DialogDescription>
        </DialogHeader>

        <ReconFormFields state={state} setState={setState} userOrgs={userOrgs} ownerOptions={ownerOptions} periods={periods} isDemo={isDemo} />

        {(orgExtras?.parentEntity || orgExtras?.taxId) && (
          <div className="rounded-md border border-border bg-surface-2/40 p-2.5 text-[11.5px] text-muted-foreground">
            Inheriting from active organisation:{" "}
            {orgExtras?.parentEntity && <span className="text-foreground font-medium">Parent {orgExtras.parentEntity}</span>}
            {orgExtras?.parentEntity && orgExtras?.taxId && " · "}
            {orgExtras?.taxId && <span className="text-foreground font-medium">Tax ID {orgExtras.taxId}</span>}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="outline" onClick={() => submit(true)}>Create & upload data</Button>
          <Button onClick={() => submit(false)}>Create reconciliation</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface EditProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  recon: ReconciliationSummary | null;
}

export function EditReconciliationDialog({ open, onOpenChange, recon }: EditProps) {
  const update = useReconciliations((s) => s.update);
  const { userOrgs, ownerOptions, periods, orgExtras, isDemo } = useReconFormHelpers(open);

  const [state, setStateRaw] = useState<FormState>({
    name: "", entity: entities[0].code, type: "AR", period: currentMonthPeriod(),
    owner: entities[0].owner, currency: entities[0].currency, slaHours: 36, approval: "two_level",
  });
  const setState = (patch: Partial<FormState>) => setStateRaw((s) => ({ ...s, ...patch }));

  useEffect(() => {
    if (open && recon) {
      setStateRaw({
        name: recon.name,
        entity: recon.entity,
        type: recon.type,
        period: recon.period,
        owner: recon.owner,
        currency: recon.currency,
        slaHours: recon.slaHours,
        approval: ((recon as any).approvalHierarchy as FormState["approval"]) ?? orgExtras?.approvalHierarchy ?? "two_level",
      });
    }
  }, [open, recon, orgExtras?.approvalHierarchy]);

  const submit = () => {
    if (!recon) return;
    if (!state.name.trim()) { toast.error("Please enter a name"); return; }
    const entityDef = entities.find((x) => x.code === state.entity)?.currency;
    const currency = state.currency || orgExtras?.defaultCurrency || entityDef || recon.currency;
    update(recon.id, {
      name: state.name.trim(),
      entity: state.entity as EntityCode,
      type: state.type,
      period: state.period,
      owner: state.owner,
      currency,
      slaHours: state.slaHours,
      ...({ approvalHierarchy: state.approval } as any),
    });
    toast.success("Reconciliation updated", { description: `${recon.id} · ${state.name.trim()}` });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display">Edit reconciliation</DialogTitle>
          <DialogDescription>Update scope, owner, period, currency and approval flow.</DialogDescription>
        </DialogHeader>
        <ReconFormFields state={state} setState={setState} userOrgs={userOrgs} ownerOptions={ownerOptions} periods={periods} isDemo={isDemo} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}>Save changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface RenameProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  reconId: string | null;
  currentName: string;
}

export function RenameReconciliationDialog({ open, onOpenChange, reconId, currentName }: RenameProps) {
  const rename = useReconciliations((s) => s.rename);
  const [name, setName] = useState(currentName);

  useEffect(() => { if (open) setName(currentName); }, [open, currentName]);

  const submit = () => {
    if (!reconId) return;
    if (!name.trim()) { toast.error("Please enter a name"); return; }
    rename(reconId, name);
    toast.success("Reconciliation renamed");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Rename reconciliation</DialogTitle>
        </DialogHeader>
        <div className="grid gap-1.5 py-2">
          <Label htmlFor="rename-recon">Name</Label>
          <Input id="rename-recon" autoFocus value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
