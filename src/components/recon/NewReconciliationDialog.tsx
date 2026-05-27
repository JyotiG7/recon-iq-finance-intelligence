import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { entities, currentPeriod, reconciliations as seedRecons } from "@/lib/mock/data";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useOrgMetadata, CURRENCY_LOV, APPROVAL_HIERARCHY_LOV, periodLOV } from "@/lib/stores/orgMetadata";
import { useAuth } from "@/app/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import type { EntityCode, ReconType } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}

const TYPES: ReconType[] = ["AR", "AP", "Bank", "Intercompany"];

export function NewReconciliationDialog({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const create = useReconciliations((s) => s.create);
  const select = useReconciliations((s) => s.select);
  const items = useReconciliations((s) => s.items);
  const { user, org: activeOrg } = useAuth();
  const orgExtras = useOrgMetadata((s) => (activeOrg ? s.byOrg[activeOrg.id] : undefined));

  // Pull other organisations the user belongs to so they appear as entity options.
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
    return () => {
      cancelled = true;
    };
  }, [user?.id, open]);

  // Owner LOV combines entity owners, owners already in use, and the current user's display name.
  const ownerOptions = useMemo(() => {
    const s = new Set<string>();
    entities.forEach((e) => s.add(e.owner));
    items.forEach((r) => r.owner && s.add(r.owner));
    seedRecons.forEach((r) => s.add(r.owner));
    if (orgExtras?.reconOwner) s.add(orgExtras.reconOwner);
    return Array.from(s).sort();
  }, [items, orgExtras]);

  const periods = useMemo(() => periodLOV(), []);

  const [name, setName] = useState("");
  const [entity, setEntity] = useState<string>(entities[0].code);
  const [type, setType] = useState<ReconType>("AR");
  const [period, setPeriod] = useState(currentPeriod);
  const [owner, setOwner] = useState(ownerOptions[0] ?? entities[0].owner);
  const [currency, setCurrency] = useState(orgExtras?.defaultCurrency ?? entities[0].currency);
  const [slaHours, setSlaHours] = useState<number>(36);
  const [approval, setApproval] = useState<"single" | "two_level" | "three_level">(
    orgExtras?.approvalHierarchy ?? "two_level",
  );

  useEffect(() => {
    const e = entities.find((x) => x.code === entity);
    if (e) {
      setOwner(e.owner);
      setCurrency(e.currency);
    }
    // If the user picked a custom org as entity, fall back to org defaults.
    const o = userOrgs.find((x) => x.id === entity);
    if (o && activeOrg?.id === o.id) {
      if (orgExtras?.reconOwner) setOwner(orgExtras.reconOwner);
      if (orgExtras?.defaultCurrency) setCurrency(orgExtras.defaultCurrency);
    }
  }, [entity, userOrgs, orgExtras, activeOrg?.id]);

  useEffect(() => {
    if (open) {
      setName("");
      setEntity(entities[0].code);
      setType("AR");
      setPeriod(currentPeriod);
      setSlaHours(36);
      setApproval(orgExtras?.approvalHierarchy ?? "two_level");
    }
  }, [open, orgExtras?.approvalHierarchy]);

  const submit = (thenUpload: boolean) => {
    if (!name.trim()) {
      toast.error("Please enter a name");
      return;
    }
    const item = create({
      name,
      entity: entity as EntityCode,
      type,
      period,
      owner,
      currency,
      slaHours,
      approvalHierarchy: approval,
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

        <div className="grid gap-4 py-2 max-h-[60vh] overflow-y-auto pr-1">
          <div className="grid gap-1.5">
            <Label htmlFor="recon-name">Name</Label>
            <Input id="recon-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. AR – Top 50 customers" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Entity / Organisation</Label>
              <Select value={entity} onValueChange={(v) => setEntity(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {userOrgs.length > 0 && (
                    <>
                      <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">Your organisations</div>
                      {userOrgs.map((o) => (
                        <SelectItem key={o.id} value={o.id}>🏢 {o.name}</SelectItem>
                      ))}
                      <div className="my-1 border-t border-border" />
                    </>
                  )}
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">Demo entities</div>
                  {entities.map((e) => (
                    <SelectItem key={e.code} value={e.code}>{e.flag} {e.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={(v) => setType(v as ReconType)}>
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
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {periods.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Owner</Label>
              <Select value={owner} onValueChange={setOwner}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ownerOptions.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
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
              <Input
                type="number"
                min={1}
                max={720}
                value={slaHours}
                onChange={(e) => setSlaHours(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Recon approval hierarchy</Label>
              <Select value={approval} onValueChange={(v) => setApproval(v as typeof approval)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {APPROVAL_HIERARCHY_LOV.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {(orgExtras?.parentEntity || orgExtras?.taxId) && (
            <div className="rounded-md border border-border bg-surface-2/40 p-2.5 text-[11.5px] text-muted-foreground">
              Inheriting from active organisation:{" "}
              {orgExtras?.parentEntity && <span className="text-foreground font-medium">Parent {orgExtras.parentEntity}</span>}
              {orgExtras?.parentEntity && orgExtras?.taxId && " · "}
              {orgExtras?.taxId && <span className="text-foreground font-medium">Tax ID {orgExtras.taxId}</span>}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="outline" onClick={() => submit(true)}>Create & upload data</Button>
          <Button onClick={() => submit(false)}>Create reconciliation</Button>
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
