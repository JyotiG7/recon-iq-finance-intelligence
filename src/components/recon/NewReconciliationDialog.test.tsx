import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

// --- Hoisted mock state so individual tests can flip isDemo ---
const mockState = vi.hoisted(() => ({ isDemo: false }));

// useDemoMode → controlled by mockState
vi.mock("@/lib/useDemoMode", () => ({
  useDemoMode: () => mockState.isDemo,
}));

// AuthProvider → fixed non-demo user + active org "Test Corp QA"
vi.mock("@/app/AuthProvider", () => ({
  useAuth: () => ({
    user: { id: "user-sanjay" },
    profile: { full_name: "Sanjay Gupta", is_demo: false },
    org: { id: "org-test", name: "Test Corp QA" },
  }),
}));

// Reconciliations store — empty items, stub create/select/update so demo owners don't leak via seed
vi.mock("@/lib/stores/reconciliations", () => {
  const state = {
    items: [],
    selectedId: null,
    create: vi.fn((input: any) => ({ id: "REC-TEST-001", ...input })),
    select: vi.fn(),
    update: vi.fn(),
    rename: vi.fn(),
  };
  const useReconciliations: any = (sel: any) => sel(state);
  return { useReconciliations };
});

// orgMetadata store — no defaults set for org-test
vi.mock("@/lib/stores/orgMetadata", async () => {
  const actual = await vi.importActual<any>("@/lib/stores/orgMetadata");
  const useOrgMetadata: any = (sel: any) => sel({ byOrg: {} });
  return { ...actual, useOrgMetadata };
});

// Supabase — return the two user orgs
vi.mock("@/integrations/supabase/client", () => {
  const builder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockResolvedValue({
      data: [
        { organizations: { id: "org-test", name: "Test Corp QA" } },
        { organizations: { id: "org-sanjay", name: "Sanjay's Workspace" } },
      ],
    }),
  };
  return { supabase: { from: vi.fn(() => builder) } };
});

// Avoid sonner toast side-effects
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { NewReconciliationDialog, EditReconciliationDialog } from "./NewReconciliationDialog";
import type { ReconciliationSummary } from "@/lib/types";

function renderDialog(ui: React.ReactNode) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

const openEntitySelect = async (user: ReturnType<typeof userEvent.setup>) => {
  const trigger = screen.getAllByRole("combobox")[0]; // Entity/Organisation is first
  await user.click(trigger);
  return trigger;
};

describe("NewReconciliationDialog — non-demo user", () => {
  beforeEach(() => {
    mockState.isDemo = false;
  });

  it("shows only real organisations, hides demo entities, uses correct defaults", async () => {
    const user = userEvent.setup();
    renderDialog(<NewReconciliationDialog open onOpenChange={() => {}} />);

    // Wait for async userOrgs fetch to populate trigger value
    expect(
      await screen.findByText("🏢 Test Corp QA", undefined, { timeout: 2000 })
    ).toBeInTheDocument();

    // Currency default → USD
    expect(screen.getByText("USD — US Dollar")).toBeInTheDocument();

    // Owner default → profile name (sorted ownerOptions has only "Sanjay Gupta")
    expect(screen.getByText("Sanjay Gupta")).toBeInTheDocument();

    // Open Entity select and inspect options
    await openEntitySelect(user);
    const listbox = await screen.findByRole("listbox");
    const utils = within(listbox);

    expect(utils.getByText("Your organisations")).toBeInTheDocument();
    expect(utils.getByText(/Test Corp QA/)).toBeInTheDocument();
    expect(utils.getByText(/Sanjay's Workspace/)).toBeInTheDocument();

    // Demo entities must NOT be present
    expect(utils.queryByText("Demo entities")).not.toBeInTheDocument();
    expect(utils.queryByText(/Acme Holdings Ltd/)).not.toBeInTheDocument();
    expect(utils.queryByText(/Acme US Inc\./)).not.toBeInTheDocument();
    expect(utils.queryByText(/Acme India Pvt Ltd/)).not.toBeInTheDocument();
  });
});

describe("EditReconciliationDialog — non-demo user", () => {
  beforeEach(() => {
    mockState.isDemo = false;
  });

  it("hides demo entities and pre-fills from the passed reconciliation", async () => {
    const user = userEvent.setup();
    const recon = {
      id: "REC-REAL-001",
      name: "Q2 AR – Top customers",
      entity: "org-test",
      type: "AR",
      period: "2026-05",
      status: "in_progress",
      owner: "Sanjay Gupta",
      exceptions: 0,
      matched: 0,
      total: 0,
      value: 0,
      currency: "EUR",
      lastRun: "—",
      slaHours: 48,
      hoursToSla: 48,
    } as unknown as ReconciliationSummary;

    renderDialog(<EditReconciliationDialog open onOpenChange={() => {}} recon={recon} />);

    // Pre-filled name
    expect(await screen.findByDisplayValue("Q2 AR – Top customers")).toBeInTheDocument();
    // Pre-filled entity (active org name from supabase mock)
    expect(await screen.findByText("🏢 Test Corp QA")).toBeInTheDocument();
    // Pre-filled currency
    expect(screen.getByText("EUR — Euro")).toBeInTheDocument();

    // Open entity select — no demo entities
    await openEntitySelect(user);
    const listbox = await screen.findByRole("listbox");
    expect(within(listbox).queryByText("Demo entities")).not.toBeInTheDocument();
    expect(within(listbox).queryByText(/Acme Holdings Ltd/)).not.toBeInTheDocument();
  });
});

describe("NewReconciliationDialog — demo user (counter-test)", () => {
  beforeEach(() => {
    mockState.isDemo = true;
  });

  it("still surfaces demo entities so the demo path isn't accidentally removed", async () => {
    const user = userEvent.setup();
    renderDialog(<NewReconciliationDialog open onOpenChange={() => {}} />);

    // Wait for async load
    await screen.findByText(/Acme Holdings Ltd/, undefined, { timeout: 2000 });

    await openEntitySelect(user);
    const listbox = await screen.findByRole("listbox");
    const utils = within(listbox);

    expect(utils.getByText("Demo entities")).toBeInTheDocument();
    expect(utils.getByText(/Acme Holdings Ltd/)).toBeInTheDocument();
    expect(utils.getByText(/Acme US Inc\./)).toBeInTheDocument();
  });
});
