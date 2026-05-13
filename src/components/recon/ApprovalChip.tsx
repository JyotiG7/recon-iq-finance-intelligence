import { Clock, CheckCircle2, XCircle, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ApprovalStatus } from "@/lib/stores/approvals";

const META: Record<
  ApprovalStatus,
  { label: string; cls: string; Icon: typeof Clock }
> = {
  pending: { label: "Pending", cls: "border-muted-foreground/30 bg-surface-2 text-muted-foreground", Icon: Clock },
  reviewed: { label: "Reviewed", cls: "border-info/30 bg-info/10 text-info", Icon: Eye },
  approved: { label: "Approved", cls: "border-success/30 bg-success/10 text-success", Icon: CheckCircle2 },
  rejected: { label: "Rejected", cls: "border-danger/30 bg-danger/10 text-danger", Icon: XCircle },
};

export function ApprovalChip({
  status,
  size = "xs",
  className,
}: {
  status: ApprovalStatus;
  size?: "xs" | "sm";
  className?: string;
}) {
  const m = META[status];
  const padCls = size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]";
  const icon = size === "xs" ? "size-2.5" : "size-3";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border font-medium",
        m.cls,
        padCls,
        className,
      )}
    >
      <m.Icon className={icon} />
      {m.label}
    </span>
  );
}
