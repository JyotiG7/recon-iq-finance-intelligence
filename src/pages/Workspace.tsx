import { useMemo } from "react";
import { Upload, GitMerge, AlertTriangle, Filter, RotateCcw } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/shared/PageHeader";
import { cn } from "@/lib/utils";
import { useExceptions } from "@/lib/stores/exceptions";
import { useEngineStats } from "@/lib/stores/engineStats";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useActiveUploadSlot } from "@/lib/stores/upload";
import { useMatchingFilters, type ConfidenceFilter } from "@/lib/stores/matchingFilters";
import UploadCenter from "@/pages/UploadCenter";
import ReconciliationEngine from "@/pages/ReconciliationEngine";
import Exceptions from "@/pages/Exceptions";

type TabKey = "upload" | "matching" | "exceptions";

export default function Workspace() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as TabKey) || "matching";
  const navigate = useNavigate();
  const setTab = (v: string) => {
    const next = new URLSearchParams(params);
    next.set("tab", v);
    setParams(next, { replace: true });
  };

  const exceptions = useExceptions((s) => s.items);
  const selectedReconId = useReconciliations((s) => s.selectedId);
  const selectedRecon = useReconciliations((s) =>
    s.items.find((r) => r.id === s.selectedId),
  );
  const { sourceA: stagedA, sourceB: stagedB } = useActiveUploadSlot(selectedReconId);
  const engineStats = useEngineStats((s) =>
    selectedReconId ? s.byRecon[selectedReconId] : undefined,
  );

  const kpis = useMemo(() => {
    // Prefer live engine stats (updated as the user runs / accepts / rejects
    // matches), then fall back to the persisted reconciliation record, then
    // staged data + exceptions store.
    const stagedTotal = (stagedA?.rows.length ?? 0) + (stagedB?.rows.length ?? 0);
    const total = engineStats?.total ?? selectedRecon?.total ?? stagedTotal;
    const matched = engineStats?.matched ?? selectedRecon?.matched ?? 0;
    const autoPct = total > 0 ? Math.round((matched / total) * 100) : 0;
    const scoped = selectedReconId
      ? exceptions.filter((e) => e.reconId === selectedReconId)
      : [];
    const reviewFromStore = scoped.filter(
      (e) => e.status === "investigating" || e.status === "pending_approval",
    ).length;
    const openFromStore = scoped.filter((e) => e.status !== "resolved").length;
    const review = engineStats?.pendingReview ?? reviewFromStore;
    const open =
      engineStats?.exceptions ?? selectedRecon?.exceptions ?? openFromStore;
    return { total, autoPct, review, open };
  }, [exceptions, selectedReconId, selectedRecon, stagedA, stagedB, engineStats]);


  return (
    <div className="px-4 sm:px-6 py-4 max-w-[1600px] mx-auto">
      <PageHeader
        title="Workspace"
        description="Upload data, run AI matches, and resolve exceptions — all in one place."
      />

      <Tabs value={tab} onValueChange={setTab} className="mt-2">
        <TabsList className="bg-surface-2 p-1 h-auto">
          <TabTrigger value="upload" icon={Upload} label="Data Upload" />
          <TabTrigger value="matching" icon={GitMerge} label="Matching Dashboard" />
          <TabTrigger value="exceptions" icon={AlertTriangle} label="Exceptions & Review" badge={kpis.open || undefined} />
        </TabsList>

        <TabsContent value="upload" className="mt-4">
          <EmbeddedPage>
            <UploadCenter />
          </EmbeddedPage>
        </TabsContent>

        <TabsContent value="matching" className="mt-4 space-y-4">
          {selectedRecon && <ScopeBanner recon={selectedRecon} />}
          <KpiBar
            total={kpis.total}
            autoPct={kpis.autoPct}
            review={kpis.review}
            open={kpis.open}
            onOpenExceptions={() => setTab("exceptions")}
          />
          <QuickFilters />
          <EmbeddedPage>
            <ReconciliationEngine />
          </EmbeddedPage>
        </TabsContent>

        <TabsContent value="exceptions" className="mt-4 space-y-4">
          {selectedRecon && <ScopeBanner recon={selectedRecon} />}
          <EmbeddedPage>
            <Exceptions />
          </EmbeddedPage>
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Strips the inner page's outer padding so it sits flush within the tab. */
function EmbeddedPage({ children }: { children: React.ReactNode }) {
  return <div className="[&>div:first-child]:!px-0 [&>div:first-child]:!py-0 [&>div:first-child]:!max-w-none">{children}</div>;
}

function ScopeBanner({ recon }: { recon: { id: string; name: string; period: string } }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 px-3 py-2 text-[12px] text-muted-foreground flex items-center gap-2 flex-wrap">
      <span className="text-[10.5px] uppercase tracking-wider font-medium text-foreground">Scope</span>
      <span className="font-mono">{recon.id}</span>
      <span>·</span>
      <span>{recon.name}</span>
      <span>·</span>
      <span>{recon.period}</span>
    </div>
  );
}

function TabTrigger({
  value,
  icon: Icon,
  label,
  badge,
}: {
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  badge?: number;
}) {
  return (
    <TabsTrigger
      value={value}
      className="gap-2 px-4 py-2 data-[state=active]:bg-background data-[state=active]:shadow-sm"
    >
      <Icon className="size-3.5" />
      <span className="text-[13px] font-medium">{label}</span>
      {badge ? (
        <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-danger/15 text-danger">
          {badge}
        </span>
      ) : null}
    </TabsTrigger>
  );
}

function KpiBar({
  total,
  autoPct,
  review,
  open,
  onOpenExceptions,
}: {
  total: number;
  autoPct: number;
  review: number;
  open: number;
  onOpenExceptions: () => void;
}) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Kpi label="Total transactions" value={total.toLocaleString()} tone="info" />
      <Kpi label="Auto-matched" value={`${autoPct}%`} tone="success" />
      <Kpi label="Pending review" value={review.toString()} tone="warning" />
      <Kpi label="Exceptions" value={open.toString()} tone="danger" onClick={onOpenExceptions} />
    </div>
  );
}

function Kpi({
  label,
  value,
  tone,
  onClick,
}: {
  label: string;
  value: string;
  tone: "info" | "success" | "warning" | "danger";
  onClick?: () => void;
}) {
  const cls = {
    info: "border-info/30 bg-info/5",
    success: "border-success/30 bg-success/5",
    warning: "border-warning/30 bg-warning/5",
    danger: "border-danger/30 bg-danger/5",
  }[tone];
  const text = {
    info: "text-info",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "rounded-xl border p-3 text-left transition-colors",
        cls,
        onClick && "hover:bg-surface-2/60 cursor-pointer",
      )}
    >
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
        {label}
      </div>
      <div className={cn("font-display text-2xl font-bold tabular mt-0.5", text)}>{value}</div>
    </button>
  );
}

function QuickFilters() {
  const { confidence, minAmount, maxAmount, vendor, setConfidence, setMin, setMax, setVendor, reset } =
    useMatchingFilters();

  const hasAny =
    confidence !== "all" || minAmount != null || maxAmount != null || vendor.length > 0;

  return (
    <div className="rounded-xl border border-border bg-surface-1 p-3">
      <div className="flex items-center gap-2 mb-2.5">
        <Filter className="size-3.5 text-muted-foreground" />
        <span className="text-[12px] font-medium">Quick filters</span>
        {hasAny && (
          <Button variant="ghost" size="sm" className="ml-auto h-7 px-2 text-[11px] gap-1" onClick={reset}>
            <RotateCcw className="size-3" />
            Clear
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div>
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Confidence
          </label>
          <Select value={confidence} onValueChange={(v) => setConfidence(v as ConfidenceFilter)}>
            <SelectTrigger className="h-8 mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All confidence</SelectItem>
              <SelectItem value="auto">Auto (≥ 85%)</SelectItem>
              <SelectItem value="review">Review (60–84%)</SelectItem>
              <SelectItem value="manual">Manual (&lt; 60%)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Min amount
          </label>
          <Input
            type="number"
            inputMode="decimal"
            placeholder="0"
            className="h-8 mt-1"
            value={minAmount ?? ""}
            onChange={(e) => setMin(e.target.value === "" ? null : Number(e.target.value))}
          />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Max amount
          </label>
          <Input
            type="number"
            inputMode="decimal"
            placeholder="∞"
            className="h-8 mt-1"
            value={maxAmount ?? ""}
            onChange={(e) => setMax(e.target.value === "" ? null : Number(e.target.value))}
          />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Vendor / customer
          </label>
          <Input
            placeholder="e.g. Globex"
            className="h-8 mt-1"
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
