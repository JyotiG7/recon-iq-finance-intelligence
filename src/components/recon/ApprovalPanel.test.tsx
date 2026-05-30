import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, within, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApprovalPanel } from "./ApprovalPanel";
import { useApprovals } from "@/lib/stores/approvals";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useRole } from "@/lib/stores/role";
import { cn } from "@/lib/utils";
import type { MatchRow } from "@/lib/types";

// Sonner toasts are side-effects that pull window APIs — silence them.
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const fakeMatch = { id: "MATCH-UI-1" } as unknown as MatchRow;

/**
 * Minimal SLA pill that lives next to the ApprovalPanel and reads the
 * reconciliation directly from the zustand store. Mirrors the formula used in
 * Reconciliations.tsx so the test exercises the real subscription path.
 */
function ReconSlaPill({ reconId }: { reconId: string }) {
  const recon = useReconciliations((s) => s.items.find((r) => r.id === reconId));
  if (!recon) return null;
  const hrs = recon.hoursToSla ?? 0;
  return (
    <span
      data-testid="sla-pill"
      data-status={recon.status}
      className={cn(
        "rounded px-2 py-0.5 text-[11px]",
        hrs < 0
          ? "bg-danger/10 text-danger"
          : hrs < 12
          ? "bg-warning/10 text-warning"
          : "text-muted-foreground",
      )}
    >
      {hrs < 0 ? `${Math.abs(hrs)}h late` : `${hrs}h left`} · {recon.status}
    </span>
  );
}

describe("ApprovalPanel + reconciliation SLA — live UI updates", () => {
  beforeEach(() => {
    useApprovals.setState({ records: {} });
    useReconciliations.getState().reset();
    // Controller can both review and approve, so all action buttons render.
    useRole.setState({ role: "controller" });
  });

  it("updates the approval chip, stamps, and audit log in real time as actions are taken", async () => {
    const user = userEvent.setup();
    render(<ApprovalPanel match={fakeMatch} />);

    // Initial state: chip says Pending, no stamps, no audit log
    const header = screen.getByText("Approval").parentElement!;
    expect(within(header).getByText("Pending")).toBeInTheDocument();
    expect(screen.queryByText(/Audit log/)).not.toBeInTheDocument();

    // Mark reviewed
    await user.click(screen.getByRole("button", { name: /Mark reviewed/i }));
    expect(within(header).getByText("Reviewed")).toBeInTheDocument();
    expect(within(header).queryByText("Pending")).not.toBeInTheDocument();

    // Reviewed stamp + audit log appear immediately
    expect(screen.getAllByText(/Reviewed/i).length).toBeGreaterThanOrEqual(2); // chip + stamp
    expect(screen.getByText(/Audit log · 1/)).toBeInTheDocument();
    expect(screen.getByText("pending → reviewed")).toBeInTheDocument();

    // Approve
    await user.click(screen.getByRole("button", { name: /Approve match/i }));
    expect(within(header).getByText("Approved")).toBeInTheDocument();
    expect(screen.getByText(/Audit log · 2/)).toBeInTheDocument();
    expect(screen.getByText("reviewed → approved")).toBeInTheDocument();

    // After finalisation the action buttons are gone and Reopen is offered
    expect(
      screen.queryByRole("button", { name: /Approve match/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reopen/i })).toBeInTheDocument();

    // Underlying store reflects the same transitions
    const rec = useApprovals.getState().records[fakeMatch.id];
    expect(rec.status).toBe("approved");
    expect(rec.events.map((e) => e.action)).toEqual(["approve", "review"]);
  });

  it("reflects reconciliation SLA + status changes live from the store", () => {
    const created = useReconciliations.getState().create({
      name: "AR – Live SLA",
      entity: "ACME-US",
      type: "AR",
      owner: "Sanjay Gupta",
      currency: "USD",
      slaHours: 22,
    });

    render(<ReconSlaPill reconId={created.id} />);

    const pill = screen.getByTestId("sla-pill");
    expect(pill).toHaveTextContent("22h left");
    expect(pill).toHaveTextContent("not_started");
    expect(pill.className).not.toMatch(/text-danger/);

    // Run completes → status moves to "review"
    act(() => {
      useReconciliations.getState().applyRunResult(created.id, {
        matched: 100,
        total: 100,
        exceptions: 0,
        value: 1_000,
      });
    });
    expect(pill).toHaveTextContent("review");

    // SLA breach → pill swaps to danger styling and "late" copy
    act(() => {
      useReconciliations.getState().update(created.id, { hoursToSla: -3 });
    });
    expect(pill).toHaveTextContent("3h late");
    expect(pill.className).toMatch(/text-danger/);

    // Close and rollover → original goes complete, pill text follows
    act(() => {
      useReconciliations.getState().closeAndRollover(created.id);
    });
    expect(pill).toHaveTextContent("complete");
  });
});
