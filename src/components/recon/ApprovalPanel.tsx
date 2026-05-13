import { useState } from "react";
import { Check, X, Eye, MessageSquare, RotateCcw, ShieldCheck, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useRole, roleMeta } from "@/lib/stores/role";
import {
  useApprovals,
  isReviewer,
  isApprover,
  approvalLabel,
  type ApprovalAction,
} from "@/lib/stores/approvals";
import { ApprovalChip } from "./ApprovalChip";
import type { MatchRow } from "@/lib/types";

const ACTION_META: Record<ApprovalAction, { label: string; cls: string; Icon: typeof Check }> = {
  review: { label: "Marked reviewed", cls: "text-info bg-info/10", Icon: Eye },
  approve: { label: "Approved", cls: "text-success bg-success/10", Icon: Check },
  reject: { label: "Rejected", cls: "text-danger bg-danger/10", Icon: X },
  comment: { label: "Comment", cls: "text-muted-foreground bg-surface-2", Icon: MessageSquare },
  reopen: { label: "Reopened", cls: "text-warning bg-warning/10", Icon: RotateCcw },
};

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ApprovalPanel({ match }: { match: MatchRow }) {
  const role = useRole((s) => s.role);
  const meta = roleMeta(role);
  const actor = { role, label: meta.label };

  const record = useApprovals((s) => s.records[match.id]);
  const review = useApprovals((s) => s.review);
  const approve = useApprovals((s) => s.approve);
  const reject = useApprovals((s) => s.reject);
  const reopen = useApprovals((s) => s.reopen);
  const comment = useApprovals((s) => s.comment);

  const status = record?.status ?? "pending";
  const events = record?.events ?? [];

  const [text, setText] = useState("");
  const reviewer = isReviewer(role);
  const approver = isApprover(role);
  const final = status === "approved" || status === "rejected";

  const submit = (action: "review" | "approve" | "reject") => {
    const fn = action === "review" ? review : action === "approve" ? approve : reject;
    fn(match.id, actor, text.trim() || undefined);
    setText("");
    toast.success(`${match.id} · ${approvalLabel(action === "review" ? "reviewed" : action === "approve" ? "approved" : "rejected")}`);
  };

  const submitComment = () => {
    if (!text.trim()) return;
    comment(match.id, actor, text);
    setText("");
  };

  return (
    <div className="rounded-lg border border-border bg-surface-2/40 p-3 space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2 flex-wrap">
        <ShieldCheck className="size-3.5 text-ai" />
        <span className="text-[12px] font-medium">Approval</span>
        <ApprovalChip status={status} size="sm" className="ml-1" />
        <span className="ml-auto text-[10px] text-muted-foreground">
          Acting as <span className="font-medium text-foreground">{meta.label}</span>
        </span>
      </div>

      {/* Stamps */}
      {(record?.reviewedBy || record?.approvedBy || record?.rejectedBy) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          {record.reviewedBy && (
            <Stamp tone="info" Icon={Eye} label="Reviewed" who={record.reviewedBy.label} at={record.reviewedBy.at} />
          )}
          {record.approvedBy && (
            <Stamp tone="success" Icon={Check} label="Approved" who={record.approvedBy.label} at={record.approvedBy.at} />
          )}
          {record.rejectedBy && (
            <Stamp tone="danger" Icon={X} label="Rejected" who={record.rejectedBy.label} at={record.rejectedBy.at} />
          )}
        </div>
      )}

      {/* Comment box + actions */}
      {!final ? (
        <>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 500))}
            placeholder={
              approver
                ? "Add a comment, then approve or reject…"
                : reviewer
                ? "Add a review note…"
                : "Read-only — comments allowed."
            }
            className="min-h-[64px] text-[12px] resize-none"
          />
          <div className="flex items-center gap-1.5 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5"
              onClick={submitComment}
              disabled={!text.trim()}
            >
              <MessageSquare className="size-3.5" />Comment
            </Button>
            {reviewer && status === "pending" && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 border-info/40 text-info hover:bg-info/10 hover:text-info"
                onClick={() => submit("review")}
              >
                <Eye className="size-3.5" />Mark reviewed
              </Button>
            )}
            {approver && (
              <>
                <Button
                  size="sm"
                  className="h-8 gap-1.5 bg-success text-success-foreground hover:bg-success/90 ml-auto"
                  onClick={() => submit("approve")}
                >
                  <Check className="size-3.5" />Approve match
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 border-danger/40 text-danger hover:bg-danger/10 hover:text-danger"
                  onClick={() => submit("reject")}
                >
                  <X className="size-3.5" />Reject
                </Button>
              </>
            )}
            {!reviewer && !approver && (
              <span className="text-[11px] text-muted-foreground ml-1">
                Switch to Analyst, Manager, Controller or CFO to take action.
              </span>
            )}
          </div>
        </>
      ) : (
        <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
          <Clock className="size-3.5" />
          Decision finalized.
          {approver && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto h-7 gap-1.5 text-[11px]"
              onClick={() => {
                reopen(match.id, actor);
                toast(`${match.id} reopened`);
              }}
            >
              <RotateCcw className="size-3" />Reopen
            </Button>
          )}
        </div>
      )}

      {/* Audit log */}
      {events.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5">
            Audit log · {events.length}
          </div>
          <ScrollArea className="max-h-[180px] pr-2">
            <ul className="space-y-2">
              {events.map((e) => {
                const m = ACTION_META[e.action];
                return (
                  <li key={e.id} className="flex gap-2.5">
                    <span className={cn("size-6 rounded-md grid place-items-center shrink-0 mt-0.5", m.cls)}>
                      <m.Icon className="size-3" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px]">
                        <span className="font-medium">{e.actorLabel}</span>{" "}
                        <span className="text-muted-foreground">{m.label.toLowerCase()}</span>
                        {e.changes?.status && e.changes.status[0] !== e.changes.status[1] && (
                          <span className="ml-1 font-mono text-[10px] text-muted-foreground">
                            {e.changes.status[0]} → {e.changes.status[1]}
                          </span>
                        )}
                      </div>
                      {e.comment && (
                        <div className="text-[11.5px] text-foreground/80 mt-0.5 italic">"{e.comment}"</div>
                      )}
                      <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{fmtTime(e.at)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}

function Stamp({
  tone,
  Icon,
  label,
  who,
  at,
}: {
  tone: "info" | "success" | "danger";
  Icon: typeof Check;
  label: string;
  who: string;
  at: string;
}) {
  const cls = {
    info: "border-info/30 bg-info/5 text-info",
    success: "border-success/30 bg-success/5 text-success",
    danger: "border-danger/30 bg-danger/5 text-danger",
  }[tone];
  return (
    <div className={cn("rounded border px-2 py-1.5", cls)}>
      <div className="flex items-center gap-1.5 text-[11px] font-medium">
        <Icon className="size-3" />
        {label}
      </div>
      <div className="text-[11px] text-foreground/85 truncate">{who}</div>
      <div className="text-[10px] text-muted-foreground font-mono">{fmtTime(at)}</div>
    </div>
  );
}
