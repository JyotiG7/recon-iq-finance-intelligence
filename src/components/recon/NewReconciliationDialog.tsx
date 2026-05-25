import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { entities, currentPeriod } from "@/lib/mock/data";
import { useReconciliations } from "@/lib/stores/reconciliations";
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
  const [name, setName] = useState("");
  const [entity, setEntity] = useState<EntityCode>(entities[0].code);
  const [type, setType] = useState<ReconType>("AR");
  const [period, setPeriod] = useState(currentPeriod);
  const [owner, setOwner] = useState(entities[0].owner);
  const [currency, setCurrency] = useState(entities[0].currency);

  useEffect(() => {
    const e = entities.find((x) => x.code === entity);
    if (e) {
      setOwner(e.owner);
      setCurrency(e.currency);
    }
  }, [entity]);

  useEffect(() => {
    if (open) {
      setName("");
      setEntity(entities[0].code);
      setType("AR");
      setPeriod(currentPeriod);
    }
  }, [open]);

  const submit = (thenUpload: boolean) => {
    if (!name.trim()) {
      toast.error("Please enter a name");
      return;
    }
    const item = create({ name, entity, type, period, owner, currency });
    select(item.id);
    toast.success("Reconciliation created", { description: `${item.id} · ${item.name}` });
    onOpenChange(false);
    if (thenUpload) navigate(`/workspace?tab=upload&reconId=${encodeURIComponent(item.id)}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">New reconciliation</DialogTitle>
          <DialogDescription>Name and scope this reconciliation. You can upload data next.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="recon-name">Name</Label>
            <Input id="recon-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. AR – Top 50 customers" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Entity</Label>
              <Select value={entity} onValueChange={(v) => setEntity(v as EntityCode)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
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
              <Input value={period} onChange={(e) => setPeriod(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Owner</Label>
              <Input value={owner} onChange={(e) => setOwner(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Currency</Label>
              <Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} maxLength={3} />
            </div>
          </div>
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
