import { useMemo, useState } from "react";
import { Plus, Trash2, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useExceptionRules } from "@/lib/stores/exceptionRules";
import { useExceptions } from "@/lib/stores/exceptions";
import { applyClassification, type RuleField, type RuleOp, type RuleAction, type SuppressionRule } from "@/lib/exceptions/classify";

const FIELD_OPTS: { value: RuleField; label: string }[] = [
  { value: "title", label: "Title" },
  { value: "rootCause", label: "Root cause" },
  { value: "impact", label: "Impact (abs)" },
  { value: "category", label: "Category" },
];
const OP_OPTS: Record<RuleField, { value: RuleOp; label: string }[]> = {
  title: [{ value: "contains", label: "contains" }, { value: "equals", label: "equals" }],
  rootCause: [{ value: "equals", label: "equals" }],
  category: [{ value: "equals", label: "equals" }],
  impact: [
    { value: "lt", label: "<" }, { value: "lte", label: "≤" },
    { value: "gt", label: ">" }, { value: "gte", label: "≥" },
    { value: "equals", label: "=" },
  ],
};

export function SuppressionRulesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { policyTolerance, rules, setTolerance, addRule, updateRule, removeRule, toggleRule, resetDefaults } = useExceptionRules();
  const items = useExceptions((s) => s.items);
  const overrides = useExceptions((s) => s.manualCategoryOverrides);

  const enriched = useMemo(
    () => applyClassification(items, rules, policyTolerance, overrides),
    [items, rules, policyTolerance, overrides],
  );
  const suppressedCount = enriched.filter((e) => e.classification.isSuppressed).length;

  const [draft, setDraft] = useState<Omit<SuppressionRule, "id">>({
    name: "", enabled: true, field: "title", op: "contains", value: "", action: "suppress",
  });

  const submit = () => {
    if (!draft.name.trim()) return;
    addRule({ ...draft, id: `rule-${Date.now()}`, value: draft.field === "impact" ? Number(draft.value) : String(draft.value) });
    setDraft({ name: "", enabled: true, field: "title", op: "contains", value: "", action: "suppress" });
  };

  const ops = OP_OPTS[draft.field];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <ShieldCheck className="size-4 text-ai" /> Suppression rules
          </DialogTitle>
          <DialogDescription>
            Reduce noise. Suppressed items move to the "Non-impact" lane and stop counting against the close.
          </DialogDescription>
        </DialogHeader>

        {/* Tolerance */}
        <div className="rounded-lg border border-border bg-surface-2 p-3 flex items-center gap-3">
          <div className="flex-1">
            <div className="text-[12px] font-medium">Policy variance tolerance</div>
            <div className="text-[11px] text-muted-foreground">Auto-accept amount/reference variances at or below this $ amount.</div>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-muted-foreground">$</span>
            <Input
              type="number"
              className="h-8 w-24"
              value={policyTolerance}
              onChange={(e) => setTolerance(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Existing rules */}
        <div className="space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Active rules</div>
          {rules.length === 0 && (
            <div className="text-[12px] text-muted-foreground py-4 text-center border border-dashed border-border rounded-lg">
              No rules yet — add one below.
            </div>
          )}
          {rules.map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface-1 p-2.5">
              <Switch checked={r.enabled} onCheckedChange={() => toggleRule(r.id)} />
              <div className="flex-1 min-w-0">
                <Input
                  className="h-7 font-medium text-[13px] border-0 bg-transparent px-0 focus-visible:ring-0"
                  value={r.name}
                  onChange={(e) => updateRule(r.id, { name: e.target.value })}
                />
                <div className="text-[11px] text-muted-foreground font-mono truncate">
                  IF {r.field} {r.op} {String(r.value)} → {r.action === "suppress" ? "Suppress" : "Mark policy-accepted"}
                </div>
              </div>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-danger" onClick={() => removeRule(r.id)}>
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>

        {/* Add new */}
        <div className="rounded-lg border border-dashed border-border p-3 space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Add rule</div>
          <Input
            placeholder="Rule name (e.g. Bank charges < $50)"
            className="h-8"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Select value={draft.field} onValueChange={(v) => {
              const field = v as RuleField;
              setDraft({ ...draft, field, op: OP_OPTS[field][0].value, value: "" });
            }}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FIELD_OPTS.map((f) => (<SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select value={draft.op} onValueChange={(v) => setDraft({ ...draft, op: v as RuleOp })}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ops.map((o) => (<SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>))}
              </SelectContent>
            </Select>
            <Input
              className="h-8"
              placeholder="Value"
              type={draft.field === "impact" ? "number" : "text"}
              value={String(draft.value)}
              onChange={(e) => setDraft({ ...draft, value: e.target.value })}
            />
            <Select value={draft.action} onValueChange={(v) => setDraft({ ...draft, action: v as RuleAction })}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="suppress">Suppress</SelectItem>
                <SelectItem value="policy_accepted">Policy-accepted</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" className="gap-1.5" onClick={submit} disabled={!draft.name.trim()}>
            <Plus className="size-3.5" /> Add rule
          </Button>
        </div>

        <DialogFooter className="flex items-center gap-2 sm:justify-between">
          <div className="text-[12px] text-muted-foreground">
            <span className="font-mono tabular text-foreground">{suppressedCount}</span> exception{suppressedCount === 1 ? "" : "s"} currently suppressed
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={resetDefaults}>Reset defaults</Button>
            <Button size="sm" onClick={() => onOpenChange(false)}>Done</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
