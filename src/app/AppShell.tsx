import { useState, useCallback, useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { CommandPalette } from "./CommandPalette";
import { CopilotDock } from "@/components/copilot/CopilotDock";
import { useShortcut, useSequenceShortcut } from "@/lib/hooks/useShortcut";
import { useTheme } from "@/lib/stores/theme";
import { useAuth } from "@/app/AuthProvider";
import { useReconciliations } from "@/lib/stores/reconciliations";
import { useExceptions } from "@/lib/stores/exceptions";
import { useMatchRules } from "@/lib/stores/matchRules";
import { useExceptionCloudSync } from "@/lib/recon/cloudSync";

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const navigate = useNavigate();
  const toggleTheme = useTheme((s) => s.toggle);
  const { profile, org, isSuperAdmin } = useAuth();
  const setOrgContext = useReconciliations((s) => s.setOrgContext);
  const hydrate = useReconciliations((s) => s.hydrate);
  const hydrateExceptions = useExceptions((s) => s.hydrate);
  const setRuleOrgContext = useMatchRules((s) => s.setOrgContext);

  // Keep the reconciliations + rules stores synced to the active organization.
  useEffect(() => {
    const isDemo = !!profile?.is_demo;
    setOrgContext({ orgId: org?.id ?? null, isDemo, isSuperAdmin });
    setRuleOrgContext({ orgId: org?.id ?? null, isDemo, actorLabel: profile?.full_name ?? profile?.email ?? null });
    void hydrate();
    // Seed demo exceptions only for demo accounts; real orgs start empty.
    hydrateExceptions(isDemo);
  }, [org?.id, profile?.is_demo, profile?.full_name, profile?.email, isSuperAdmin, setOrgContext, setRuleOrgContext, hydrate, hydrateExceptions]);
  // Hydrate + mirror the exceptions workspace to Lovable Cloud (real orgs only).
  useExceptionCloudSync(!!profile?.is_demo);




  useShortcut("mod+k", useCallback(() => setCmdOpen((v) => !v), []));
  useShortcut("t", useCallback(() => toggleTheme(), [toggleTheme]));
  useSequenceShortcut(["g", "d"], () => navigate("/app"));
  useSequenceShortcut(["g", "r"], () => navigate("/reconciliations"));
  useSequenceShortcut(["g", "e"], () => navigate("/exceptions"));
  useSequenceShortcut(["g", "u"], () => navigate("/upload"));

  return (
    <div className="relative min-h-screen w-full flex bg-background">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-grid" />
      <Sidebar collapsed={collapsed} />
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        <TopBar onToggleSidebar={() => setCollapsed((v) => !v)} onOpenCmdK={() => setCmdOpen(true)} />
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
      <CopilotDock />
    </div>
  );
}
