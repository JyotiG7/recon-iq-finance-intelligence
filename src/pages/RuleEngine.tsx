import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Sparkles, Settings2, Trash2, ArrowUp, ArrowDown, Brain, Eye, Filter, Power } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { useMatchRules, SEEDED_RULE_IDS, type MatchRule, type RulePriority, type RuleScope, type RuleType } from "@/lib/stores/matchRules";
import { useDemoMode } from "@/lib/useDemoMode";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useAuth } from "@/app/AuthProvider";
import { entities as DEMO_ENTITIES } from "@/lib/mock/data";
import type { EntityCode } from "@/lib/types";

import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { ExecutionPanel } from "@/components/recon/ExecutionPanel";
import { AiAssistPanel } from "@/components/recon/AiAssistPanel";
import { RuleHealthPanel } from "@/components/recon/RuleHealthPanel";
import { SimulationPanel } from "@/components/recon/SimulationPanel";

const TYPE_LABEL: Record<RuleType, string> = {
  exact: "Exact Match",
  transformation: "Transformation Match",
  tolerance: "Tolerance Match",
  aggregation: "Aggregation Match",
  net_amount: "Net Amount (AI)",
  dr_vs_cr: "Dr vs Cr Match",
};

const TYPE_BLURB: Record<RuleType, string> = {
  exact: "Reference + amount + date must match precisely.",
  transformation: "Normalize references (strip prefixes, casing) before matching.",
  tolerance: "Allow small variances in amount or date window.",
  aggregation: "Group many lines into one and match the rollup.",
  net_amount: "AI builds a net amount column (Dr − Cr) on each source and reconciles on the net.",
  dr_vs_cr: "Pair +ve net on Source A with −ve net on Source B (and vice-versa).",
};

const PRIORITY_TONE: Record<RulePriority, string> = {
  high: "bg-destructive/15 text-destructive border-destructive/30",
  medium: "bg-warning/15 text-warning border-warning/30",
  low: "bg-muted text-muted-foreground border-border",
};

const SCOPE_LABEL: Record<RuleScope, string> = {
  global: "Global",
  vendor: "Vendor-specific",
  account: "Account-specific",
};

type Draft = {
  id?: string;
  name: string;
  description: string;
  type: RuleType;
  scope: RuleScope;
  scopeTarget: string;
  priority: RulePriority;
  enabled: boolean;
  referenceLogic: string;
  amountTolerance: string;
  dateWindowDays: string;
  entities: EntityCode[];
};

const emptyDraft: Draft = {
  name: "",
  description: "",
  type: "exact",
  scope: "global",
  scopeTarget: "",
  priority: "medium",
  enabled: true,
  referenceLogic: "",
  amountTolerance: "0",
  dateWindowDays: "3",
  entities: [],
};

function buildPreview(d: Draft): string[] {
  const out: string[] = [];
  out.push(`WHEN reconciling ${d.scope === "global" ? "ALL streams" : `${SCOPE_LABEL[d.scope]} = "${d.scopeTarget || "—"}"`}`);
  if (d.entities.length) out.push(`AND entity IN (${d.entities.join(", ")})`);
  if (d.referenceLogic) out.push(`APPLY reference logic: ${d.referenceLogic}`);
  if (d.amountTolerance) out.push(`AMOUNT tolerance: ±${d.amountTolerance}`);
  if (d.dateWindowDays) out.push(`DATE window: ±${d.dateWindowDays} days`);
  out.push(`THEN treat as ${TYPE_LABEL[d.type]} → priority ${d.priority.toUpperCase()}`);
  return out;
}

export default function RuleEngine() {
  const { rules: allRules, add, update, remove, toggle, reorder } = useMatchRules();
  const isDemo = useDemoMode();
  const { org: activeOrg } = useAuth();
  const recons = useReconciliations((s) => s.items);

  // Entity chips: demo mode uses Acme fixtures; real orgs derive from their
  // own reconciliations (distinct `entity`), with the active org name as a
  // guaranteed fallback so the filter is never empty.
  const entityChoices = useMemo(() => {
    if (isDemo) return DEMO_ENTITIES.map((e) => ({ code: e.code, label: `${e.flag} ${e.code}` }));
    const distinct = new Set<string>();
    for (const r of recons) if (r.entity) distinct.add(r.entity);
    if (activeOrg?.name) distinct.add(activeOrg.name);
    return Array.from(distinct).map((code) => ({ code, label: `🏢 ${code}` }));
  }, [isDemo, recons, activeOrg?.name]);

  // Real orgs must not see demo-seeded rules ("AR Distributors", "Stripe payouts", etc.).
  const rules = useMemo(
    () => (isDemo ? allRules : allRules.filter((r) => !SEEDED_RULE_IDS.has(r.id))),
    [allRules, isDemo],
  );
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [filterType, setFilterType] = useState<"all" | RuleType>("all");
  const [filterScope, setFilterScope] = useState<"all" | RuleScope>("all");
  const [search, setSearch] = useState("");


  const filtered = useMemo(() => {
    const order: RulePriority[] = ["high", "medium", "low"];
    return [...rules]
      .filter((r) => filterType === "all" || r.type === filterType)
      .filter((r) => filterScope === "all" || r.scope === filterScope)
      .filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority));
  }, [rules, filterType, filterScope, search]);

  const stats = useMemo(() => ({
    total: rules.length,
    enabled: rules.filter((r) => r.enabled).length,
    ai: rules.filter((r) => r.source !== "manual").length,
    hits: rules.reduce((n, r) => n + (r.hits || 0), 0),
  }), [rules]);

  function openCreate() {
    setDraft(emptyDraft);
    setOpen(true);
  }
  function openEdit(r: MatchRule) {
    setDraft({
      id: r.id,
      name: r.name,
      description: r.description || "",
      type: r.type,
      scope: r.scope,
      scopeTarget: r.scopeTarget || "",
      priority: r.priority,
      enabled: r.enabled,
      referenceLogic: r.conditions.referenceLogic || "",
      amountTolerance: String(r.conditions.amountTolerance ?? 0),
      dateWindowDays: String(r.conditions.dateWindowDays ?? 0),
      entities: r.conditions.entities || [],
    });
    setOpen(true);
  }

  function save() {
    if (!draft.name.trim()) {
      toast({ title: "Rule needs a name", variant: "destructive" });
      return;
    }
    const payload: Omit<MatchRule, "id" | "createdAt" | "updatedAt" | "hits"> = {
      name: draft.name.trim(),
      description: draft.description.trim(),
      type: draft.type,
      scope: draft.scope,
      scopeTarget: draft.scope === "global" ? undefined : draft.scopeTarget.trim() || undefined,
      priority: draft.priority,
      enabled: draft.enabled,
      conditions: {
        referenceLogic: draft.referenceLogic.trim() || undefined,
        amountTolerance: Number(draft.amountTolerance) || 0,
        dateWindowDays: Number(draft.dateWindowDays) || 0,
        entities: draft.entities.length ? draft.entities : undefined,
        netAmount: draft.type === "net_amount" ? true : undefined,
        drVsCr: draft.type === "dr_vs_cr" ? true : undefined,
      },
      source: "manual",
    };
    if (draft.id) {
      update(draft.id, payload);
      toast({ title: "Rule updated", description: draft.name });
    } else {
      add(payload);
      toast({ title: "Rule created", description: draft.name });
    }
    setOpen(false);
  }

  function aiSuggest() {
    setDraft((d) => ({
      ...d,
      name: d.name || "AI: normalize Stripe references",
      description: d.description || "Suggested from learned patterns over the last 30 days (94% precision).",
      type: "transformation",
      scope: "vendor",
      scopeTarget: d.scopeTarget || "Stripe",
      priority: "high",
      referenceLogic: d.referenceLogic || "strip_prefix:STRP-, po_; uppercase",
      amountTolerance: "0.5",
      dateWindowDays: "5",
    }));
    toast({ title: "AI suggestion applied", description: "Review the preview, then save." });
  }

  return (
    <div className="p-4 lg:p-6 max-w-[1400px] mx-auto">
      <PageHeader
        eyebrow="Rule Engine"
        title="AI-Assisted Match Rules"
        description="Define how ReconIQ matches transactions. Rules execute by priority, top-down. AI suggestions surface from learned patterns."
        actions={
          <Button onClick={openCreate} className="gap-1.5">
            <Plus className="size-4" /> New Rule
          </Button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Active rules" value={`${stats.enabled} / ${stats.total}`} icon={Power} />
        <StatCard label="AI / learned" value={String(stats.ai)} icon={Brain} accent="ai" />
        <StatCard label="Total matches" value={stats.hits.toLocaleString()} icon={Settings2} />
        <StatCard label="Highest priority" value={rules.find((r) => r.priority === "high" && r.enabled)?.name.slice(0, 22) + "…" || "—"} icon={ArrowUp} />
      </div>

      <Card className="p-3 mb-4 flex flex-wrap items-center gap-2">
        <Filter className="size-4 text-muted-foreground ml-1" />
        <Input
          placeholder="Search rules…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 w-48"
        />
        <Select value={filterType} onValueChange={(v) => setFilterType(v as typeof filterType)}>
          <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {(Object.keys(TYPE_LABEL) as RuleType[]).map((t) => (
              <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterScope} onValueChange={(v) => setFilterScope(v as typeof filterScope)}>
          <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All scopes</SelectItem>
            {(Object.keys(SCOPE_LABEL) as RuleScope[]).map((s) => (
              <SelectItem key={s} value={s}>{SCOPE_LABEL[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground ml-auto">
          {filtered.length} of {rules.length} shown
        </span>
      </Card>

      <div className="space-y-2">
        {filtered.map((r, i) => (
          <motion.div
            key={r.id}
            layout
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: i * 0.02 }}
          >
            <Card className={cn("p-4 group", !r.enabled && "opacity-60")}>
              <div className="flex items-start gap-4">
                <div className="flex flex-col items-center gap-1 pt-0.5">
                  <button
                    onClick={() => reorder(r.id, "up")}
                    className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                    aria-label="Increase priority"
                  >
                    <ArrowUp className="size-3.5" />
                  </button>
                  <span className={cn("text-[10px] font-bold uppercase px-1.5 rounded border", PRIORITY_TONE[r.priority])}>
                    {r.priority}
                  </span>
                  <button
                    onClick={() => reorder(r.id, "down")}
                    className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                    aria-label="Decrease priority"
                  >
                    <ArrowDown className="size-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold truncate">{r.name}</h3>
                    <Badge variant="outline" className="text-[10px]">{TYPE_LABEL[r.type]}</Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {SCOPE_LABEL[r.scope]}{r.scopeTarget ? ` · ${r.scopeTarget}` : ""}
                    </Badge>
                    {r.source !== "manual" && (
                      <Badge className="text-[10px] bg-ai/15 text-ai border-ai/30 gap-1">
                        <Sparkles className="size-2.5" /> {r.source === "learned" ? "Learned" : "AI Suggested"}
                      </Badge>
                    )}
                  </div>
                  {r.description && (
                    <p className="text-xs text-muted-foreground mt-1">{r.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    {r.conditions.referenceLogic && <span>Ref: <code className="text-foreground">{r.conditions.referenceLogic}</code></span>}
                    {r.conditions.amountTolerance != null && <span>± ${r.conditions.amountTolerance}</span>}
                    {r.conditions.dateWindowDays != null && <span>± {r.conditions.dateWindowDays}d</span>}
                    {r.conditions.entities?.length ? <span>Entities: {r.conditions.entities.join(", ")}</span> : null}
                    <span>· {r.hits ?? 0} matches</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Switch checked={r.enabled} onCheckedChange={() => toggle(r.id)} aria-label="Enable rule" />
                  <Button size="sm" variant="ghost" onClick={() => openEdit(r)} className="gap-1">
                    <Settings2 className="size-3.5" /> Edit
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => { remove(r.id); toast({ title: "Rule removed" }); }}
                    aria-label="Delete rule"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
        {filtered.length === 0 && (
          <Card className="p-10 text-center text-sm text-muted-foreground">
            {rules.length === 0 ? (
              <div className="space-y-3">
                <Settings2 className="size-6 mx-auto text-muted-foreground" />
                <div className="font-medium text-foreground">No rules yet</div>
                <div>Create matching rules to control how ReconIQ pairs transactions.</div>
                <Button onClick={openCreate} className="gap-1.5 mx-auto">
                  <Plus className="size-4" /> Create your first rule
                </Button>
              </div>
            ) : (
              "No rules match the current filters."
            )}
          </Card>
        )}
      </div>

      <AiAssistPanel />
      <ExecutionPanel />
      <SimulationPanel />
      <RuleHealthPanel />

      <RuleDialog
        open={open}
        setOpen={setOpen}
        draft={draft}
        setDraft={setDraft}
        save={save}
        aiSuggest={aiSuggest}
        entityChoices={entityChoices}
      />

    </div>
  );
}

function StatCard({
  label, value, icon: Icon, accent,
}: { label: string; value: string; icon: React.ComponentType<{ className?: string }>; accent?: "ai" }) {
  return (
    <Card className="p-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
        <Icon className={cn("size-4", accent === "ai" ? "text-ai" : "text-muted-foreground")} />
      </div>
      <div className="text-lg font-semibold mt-1 truncate">{value}</div>
    </Card>
  );
}

function RuleDialog({
  open, setOpen, draft, setDraft, save, aiSuggest, entityChoices,
}: {
  open: boolean;
  setOpen: (b: boolean) => void;
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  save: () => void;
  aiSuggest: () => void;
  entityChoices: { code: string; label: string }[];
}) {
  const preview = buildPreview(draft);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {draft.id ? "Edit rule" : "Create rule"}
            <Button size="sm" variant="outline" onClick={aiSuggest} className="ml-auto gap-1.5">
              <Sparkles className="size-3.5 text-ai" /> AI suggest
            </Button>
          </DialogTitle>
          <DialogDescription>
            Define how ReconIQ should match. Higher priority rules execute first.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="basics" className="mt-2">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="basics">Basics</TabsTrigger>
            <TabsTrigger value="conditions">Conditions</TabsTrigger>
            <TabsTrigger value="preview"><Eye className="size-3.5 mr-1" /> Preview</TabsTrigger>
          </TabsList>

          <TabsContent value="basics" className="space-y-4 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rule name">
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Strip vendor prefix — Stripe" />
              </Field>
              <Field label="Priority">
                <Select value={draft.priority} onValueChange={(v) => setDraft({ ...draft, priority: v as RulePriority })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Description">
              <Textarea
                rows={2}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="What financial control does this enforce?"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rule type">
                <Select value={draft.type} onValueChange={(v) => setDraft({ ...draft, type: v as RuleType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(TYPE_LABEL) as RuleType[]).map((t) => (
                      <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground mt-1">{TYPE_BLURB[draft.type]}</p>
              </Field>
              <Field label="Scope">
                <Select value={draft.scope} onValueChange={(v) => setDraft({ ...draft, scope: v as RuleScope })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(SCOPE_LABEL) as RuleScope[]).map((s) => (
                      <SelectItem key={s} value={s}>{SCOPE_LABEL[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {draft.scope !== "global" && (
                  <Input
                    className="mt-2"
                    placeholder={draft.scope === "vendor" ? "Vendor name (e.g. Stripe)" : "Account code (e.g. 1100)"}
                    value={draft.scopeTarget}
                    onChange={(e) => setDraft({ ...draft, scopeTarget: e.target.value })}
                  />
                )}
              </Field>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3 bg-muted/30">
              <div>
                <div className="text-sm font-medium">Enabled</div>
                <div className="text-xs text-muted-foreground">Disabled rules are skipped during matching but kept for audit.</div>
              </div>
              <Switch checked={draft.enabled} onCheckedChange={(v) => setDraft({ ...draft, enabled: v })} />
            </div>
          </TabsContent>

          <TabsContent value="conditions" className="space-y-4 pt-3">
            <Field label="Reference logic">
              <Input
                value={draft.referenceLogic}
                onChange={(e) => setDraft({ ...draft, referenceLogic: e.target.value })}
                placeholder="e.g. INV-####  ·  strip_prefix:PO-  ·  uppercase; trim"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Patterns and transformations applied to references before comparison.
              </p>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount tolerance ($)">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.amountTolerance}
                  onChange={(e) => setDraft({ ...draft, amountTolerance: e.target.value })}
                />
              </Field>
              <Field label="Date window (± days)">
                <Input
                  type="number"
                  min="0"
                  value={draft.dateWindowDays}
                  onChange={(e) => setDraft({ ...draft, dateWindowDays: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Entity filter (empty = all)">
              <div className="flex flex-wrap gap-1.5">
                {entityChoices.length === 0 && (
                  <span className="text-xs text-muted-foreground">No entities yet — create a reconciliation first.</span>
                )}
                {entityChoices.map((e) => {
                  const active = draft.entities.includes(e.code as EntityCode);
                  return (
                    <button
                      key={e.code}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          entities: active
                            ? draft.entities.filter((c) => c !== e.code)
                            : [...draft.entities, e.code as EntityCode],
                        })
                      }
                      className={cn(
                        "text-xs px-2 py-1 rounded-md border transition-colors",
                        active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background hover:bg-muted border-border",
                      )}
                    >
                      {e.label}
                    </button>
                  );
                })}

              </div>
            </Field>
          </TabsContent>

          <TabsContent value="preview" className="pt-3">
            <Card className="p-4 bg-muted/40">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Rule preview</div>
              <pre className="text-xs leading-relaxed whitespace-pre-wrap font-mono">
{preview.map((line, i) => (i === 0 ? line : `  ${line}`)).join("\n")}
              </pre>
              <Separator className="my-3" />
              <div className="text-[11px] text-muted-foreground">
                On execution, this rule will be evaluated{" "}
                <span className="font-medium text-foreground">
                  before {draft.priority === "high" ? "all medium/low rules" : draft.priority === "medium" ? "low-priority rules" : "no other rules"}
                </span>
                .
              </div>
            </Card>
          </TabsContent>
        </Tabs>

        <DialogFooter className="mt-4">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={save}>{draft.id ? "Save changes" : "Create rule"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground mb-1.5 block">{label}</Label>
      {children}
    </div>
  );
}
