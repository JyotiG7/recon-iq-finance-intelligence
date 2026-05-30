import { Sun, Moon, Keyboard, Shield, Building2 } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/stores/theme";
import { allRoles, roleMeta } from "@/lib/stores/role";
import { entities } from "@/lib/mock/data";
import { useDemoMode } from "@/lib/useDemoMode";
import { cn } from "@/lib/utils";

const ACTIONS = ["Run AI match", "Approve exception", "Upload file", "Edit settings", "Export audit", "View audit"];
const ROLE_ALLOW: Record<string, string[]> = {
  cfo: ["Approve exception", "Export audit", "View audit"],
  controller: ["Approve exception", "Run AI match", "Upload file", "Export audit", "View audit"],
  manager: ["Run AI match", "Upload file", "View audit"],
  analyst: ["Run AI match", "Upload file"],
  auditor: ["Export audit", "View audit"],
};

export default function SettingsPage() {
  const { theme, set } = useTheme();
  const isDemo = useDemoMode();
  return (
    <div className="px-6 py-6 max-w-[1200px] mx-auto">
      <PageHeader eyebrow="Workspace" title="Settings" description="Preferences, roles and shortcuts." />

      <div className="space-y-4">
        <Section title="Appearance" icon={Sun}>
          <div className="flex gap-2">
            {(["dark", "light"] as const).map((t) => (
              <button key={t} onClick={() => set(t)}
                className={cn("flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors",
                  theme === t ? "border-ai bg-ai/10 text-ai" : "border-border bg-surface-2 hover:bg-surface-3")}>
                {t === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
                {t === "dark" ? "Dark" : "Light"}
              </button>
            ))}
          </div>
        </Section>

        {isDemo && (
          <Section title="Default entity" icon={Building2}>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {entities.map((e) => (
                <button key={e.code} className="text-left rounded-lg border border-border bg-surface-2 hover:bg-surface-3 p-3 transition-colors">
                  <div className="flex items-center gap-2"><span>{e.flag}</span><span className="font-medium text-sm">{e.name}</span></div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{e.region} · {e.currency}</div>
                </button>
              ))}
            </div>
          </Section>
        )}

        <Section title="Role-based access (RBAC)" icon={Shield}>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Action</th>
                  {allRoles.map((r) => <th key={r} className="text-center px-4 py-2 font-medium">{roleMeta(r).label}</th>)}
                </tr>
              </thead>
              <tbody>
                {ACTIONS.map((a) => (
                  <tr key={a} className="border-t border-border">
                    <td className="px-4 py-2 text-[13px]">{a}</td>
                    {allRoles.map((r) => (
                      <td key={r} className="px-4 py-2 text-center">
                        {ROLE_ALLOW[r].includes(a)
                          ? <span className="inline-block size-2 rounded-full bg-success" />
                          : <span className="inline-block size-2 rounded-full bg-muted" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Keyboard shortcuts" icon={Keyboard}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[13px]">
            {[["⌘ K", "Open command palette"], ["g d", "Go to dashboard"], ["g r", "Go to reconciliations"], ["g e", "Go to exceptions"], ["g u", "Go to upload"], ["t", "Toggle theme"]].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-md border border-border bg-surface-2 px-3 py-2">
                <span>{v}</span>
                <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-surface-3 border border-border">{k}</kbd>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: typeof Sun; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-surface-1 shadow-glass p-5">
      <div className="flex items-center gap-2 mb-4">
        <div className="size-7 rounded-md bg-surface-2 grid place-items-center"><Icon className="size-3.5 text-muted-foreground" /></div>
        <div className="font-display font-semibold">{title}</div>
      </div>
      {children}
    </div>
  );
}
