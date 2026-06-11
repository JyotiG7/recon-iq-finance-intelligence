import { cn } from "@/lib/utils";
import type { ReconStatus, ExceptionStatus, ExceptionPriority, MatchType } from "@/lib/types";

const RECON_STATUS: Record<ReconStatus, { label: string; cls: string }> = {
  not_started: { label: "Not started", cls: "bg-muted text-muted-foreground" },
  in_progress: { label: "In progress", cls: "bg-info/10 text-info" },
  review:      { label: "In review",   cls: "bg-warning/10 text-warning" },
  blocked:     { label: "Blocked",     cls: "bg-danger/10 text-danger" },
  complete:    { label: "Complete",    cls: "bg-success/10 text-success" },
};

export function ReconStatusBadge({ status }: { status: ReconStatus }) {
  const m = RECON_STATUS[status];
  return <span className={cn("inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full", m.cls)}>
    <span className="size-1.5 rounded-full bg-current opacity-80" />{m.label}
  </span>;
}

const EXC_STATUS: Record<ExceptionStatus, { label: string; cls: string }> = {
  open:               { label: "Open",                cls: "bg-danger/10 text-danger" },
  investigating:      { label: "Investigating",       cls: "bg-info/10 text-info" },
  pending_approval:   { label: "Pending approval",    cls: "bg-warning/10 text-warning" },
  resolved:           { label: "Resolved",            cls: "bg-success/10 text-success" },
  disputed:           { label: "Disputed",            cls: "bg-accent/10 text-accent" },
  carried_forward:    { label: "Carried forward",     cls: "bg-muted text-muted-foreground" },
};
export function ExceptionStatusBadge({ status }: { status: ExceptionStatus }) {
  const m = EXC_STATUS[status];
  return <span className={cn("inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full", m.cls)}>{m.label}</span>;
}

const EXC_PRIORITY: Record<ExceptionPriority, string> = {
  critical: "bg-danger text-danger-foreground",
  high: "bg-warning text-warning-foreground",
  medium: "bg-info/15 text-info",
  low: "bg-muted text-muted-foreground",
};
export function PriorityBadge({ priority }: { priority: ExceptionPriority }) {
  return <span className={cn("text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded", EXC_PRIORITY[priority])}>{priority}</span>;
}

const MATCH_TYPE: Record<MatchType, string> = {
  exact: "bg-success/10 text-success border-success/20",
  fuzzy: "bg-ai/10 text-ai border-ai/20",
  many_to_one: "bg-info/10 text-info border-info/20",
  one_to_many: "bg-info/10 text-info border-info/20",
  many_to_many: "bg-accent/10 text-accent border-accent/20",
  suggested: "bg-warning/10 text-warning border-warning/20",
};
const MATCH_LABEL: Record<MatchType, string> = {
  exact: "1:1 Exact",
  fuzzy: "1:1 Fuzzy",
  many_to_one: "M : 1",
  one_to_many: "1 : M",
  many_to_many: "M : M",
  suggested: "Suggested",
};
export function MatchTypeBadge({ type }: { type: MatchType }) {
  return <span className={cn("text-[10px] font-semibold px-1.5 py-0.5 rounded border", MATCH_TYPE[type])}>{MATCH_LABEL[type]}</span>;
}
