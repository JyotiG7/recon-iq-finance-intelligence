import { describe, it, expect, beforeEach } from "vitest";
import { useApprovals } from "@/lib/stores/approvals";
import { useReconciliations } from "@/lib/stores/reconciliations";

/**
 * Regression coverage for the reconciliation approval workflow.
 *
 * Locks in:
 *  - approval state machine (pending → reviewed → approved/rejected, plus reopen)
 *  - audit trail: every transition appends an event with actor, action and
 *    status-diff in `changes`
 *  - SLA / status changes on the reconciliation itself when a run completes
 *    and when the period is closed-and-rolled-over
 */

const analyst = { role: "analyst", label: "Sanjay Gupta" } as const;
const controller = { role: "controller", label: "C. Director" } as const;

const resetStores = () => {
  useApprovals.setState({ records: {} });
  useReconciliations.getState().reset();
};

describe("Approval workflow — state machine + audit trail", () => {
  beforeEach(resetStores);

  it("transitions pending → reviewed → approved and logs every event in order", () => {
    const matchId = "MATCH-AUDIT-1";
    const api = useApprovals.getState();

    api.review(matchId, analyst, "looks good on first pass");
    api.approve(matchId, controller, "final sign-off");

    const rec = useApprovals.getState().records[matchId];
    expect(rec.status).toBe("approved");
    expect(rec.reviewedBy?.label).toBe("Sanjay Gupta");
    expect(rec.approvedBy?.role).toBe("controller");

    // Events are prepended (newest first)
    expect(rec.events).toHaveLength(2);
    expect(rec.events[0].action).toBe("approve");
    expect(rec.events[0].changes?.status).toEqual(["reviewed", "approved"]);
    expect(rec.events[0].comment).toBe("final sign-off");
    expect(rec.events[1].action).toBe("review");
    expect(rec.events[1].changes?.status).toEqual(["pending", "reviewed"]);
  });

  it("supports the reject path and reopen restores pending state with audit entry", () => {
    const matchId = "MATCH-AUDIT-2";
    const api = useApprovals.getState();

    api.reject(matchId, controller, "amount mismatch");
    let rec = useApprovals.getState().records[matchId];
    expect(rec.status).toBe("rejected");
    expect(rec.rejectedBy?.label).toBe("C. Director");
    expect(rec.events[0].action).toBe("reject");
    expect(rec.events[0].changes?.status).toEqual(["pending", "rejected"]);

    api.reopen(matchId, controller);
    rec = useApprovals.getState().records[matchId];
    expect(rec.status).toBe("pending");
    expect(rec.approvedBy).toBeUndefined();
    expect(rec.rejectedBy).toBeUndefined();
    expect(rec.events[0].action).toBe("reopen");
    expect(rec.events[0].changes?.status).toEqual(["rejected", "pending"]);
  });

  it("is idempotent: review/reopen after finalisation are no-ops, comments still append", () => {
    const matchId = "MATCH-AUDIT-3";
    const api = useApprovals.getState();

    api.approve(matchId, controller);
    const beforeReview = useApprovals.getState().records[matchId].events.length;
    api.review(matchId, analyst, "too late"); // should be ignored — already approved
    const afterReview = useApprovals.getState().records[matchId].events.length;
    expect(afterReview).toBe(beforeReview);
    expect(useApprovals.getState().records[matchId].status).toBe("approved");

    api.comment(matchId, analyst, "post-approval note");
    const rec = useApprovals.getState().records[matchId];
    expect(rec.status).toBe("approved"); // unchanged
    expect(rec.events[0].action).toBe("comment");
    expect(rec.events[0].comment).toBe("post-approval note");

    // Empty comments are dropped
    const len = rec.events.length;
    api.comment(matchId, analyst, "   ");
    expect(useApprovals.getState().records[matchId].events.length).toBe(len);
  });
});

describe("Reconciliation SLA / status transitions", () => {
  beforeEach(resetStores);

  it("applyRunResult moves status to review and preserves slaHours; closeAndRollover resets SLA on next period", () => {
    const recs = useReconciliations.getState();
    const created = recs.create({
      name: "AR – Regression",
      entity: "ACME-US",
      type: "AR",
      owner: "Sanjay Gupta",
      currency: "USD",
      slaHours: 24,
    });
    expect(created.status).toBe("not_started");
    expect(created.hoursToSla).toBe(24);

    // Simulate a run that fully matches → status becomes "review"
    useReconciliations.getState().applyRunResult(created.id, {
      matched: 100,
      total: 100,
      exceptions: 0,
      value: 1_000_000,
    });
    const afterRun = useReconciliations
      .getState()
      .items.find((r) => r.id === created.id)!;
    expect(afterRun.status).toBe("review");
    expect(afterRun.matched).toBe(100);
    expect(afterRun.slaHours).toBe(24);

    // Close the period and roll over — current goes complete, new item has reset hoursToSla
    const next = useReconciliations.getState().closeAndRollover(created.id)!;
    expect(next).not.toBeNull();
    expect(next.status).toBe("not_started");
    expect(next.hoursToSla).toBe(24); // SLA reset for the new period
    expect(next.period).not.toBe(afterRun.period);

    const closed = useReconciliations
      .getState()
      .items.find((r) => r.id === created.id)!;
    expect(closed.status).toBe("complete");
    // lastRun is now an ISO timestamp; lastRunAt mirrors it.
    expect(closed.lastRunAt).toBeTruthy();
    expect(closed.lastRun).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("flags SLA breach when hoursToSla goes negative and clears it after manual status update", () => {
    const recs = useReconciliations.getState();
    const created = recs.create({
      name: "Bank – SLA",
      entity: "ACME-US",
      type: "Bank",
      owner: "Sanjay Gupta",
      currency: "USD",
      slaHours: 12,
    });

    // Simulate SLA breach via update (the way TopBar/Dashboard derive "breach")
    useReconciliations.getState().update(created.id, { hoursToSla: -3 });
    let item = useReconciliations
      .getState()
      .items.find((r) => r.id === created.id)!;
    expect(item.hoursToSla).toBeLessThan(0); // breached

    // Closing the period clears the breach for the rolled-over recon
    const next = useReconciliations.getState().closeAndRollover(created.id)!;
    expect(next.hoursToSla).toBeGreaterThanOrEqual(0);

    item = useReconciliations.getState().items.find((r) => r.id === created.id)!;
    expect(item.status).toBe("complete");
  });
});
