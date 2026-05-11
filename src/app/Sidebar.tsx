import { NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { LayoutDashboard, GitMerge, AlertTriangle, Upload, ListChecks, ShieldCheck, Settings, Sparkles, Plug, Bot, ShieldAlert, FileBarChart2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRole, can } from "@/lib/stores/role";

interface Item {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  group: string;
  comingSoon?: boolean;
  requires?: Parameters<typeof can>[1];
}

const ITEMS: Item[] = [
  { to: "/", label: "Close Dashboard", icon: LayoutDashboard, group: "Workspace" },
  { to: "/reconciliations", label: "Reconciliations", icon: ListChecks, group: "Reconciliation" },
  { to: "/engine", label: "AI Match Engine", icon: GitMerge, group: "Reconciliation", badge: "AI" },
  { to: "/exceptions", label: "Exceptions", icon: AlertTriangle, group: "Reconciliation" },
  { to: "/upload", label: "Smart Upload", icon: Upload, group: "Reconciliation" },
  { to: "/audit", label: "Audit Trail", icon: ShieldCheck, group: "Governance", requires: "view_audit" },
  { to: "/team", label: "Team", icon: Users, group: "Governance" },
  { to: "/copilot", label: "AI Copilot", icon: Bot, group: "Intelligence", comingSoon: true },
  { to: "/risk", label: "Risk Intelligence", icon: ShieldAlert, group: "Intelligence", comingSoon: true },
  { to: "/erp", label: "ERP Integrations", icon: Plug, group: "Intelligence", comingSoon: true },
  { to: "/reports", label: "Reports", icon: FileBarChart2, group: "Intelligence", comingSoon: true },
  { to: "/settings", label: "Settings", icon: Settings, group: "System" },
];

export function Sidebar({ collapsed }: { collapsed: boolean }) {
  const role = useRole((s) => s.role);
  const { pathname } = useLocation();

  const visible = ITEMS.filter((i) => !i.requires || can(role, i.requires));
  const groups = Array.from(new Set(visible.map((i) => i.group)));

  return (
    <aside
      className={cn(
        "h-screen sticky top-0 shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-300 z-30",
        collapsed ? "w-[68px]" : "w-[252px]",
      )}
    >
      <div className={cn("flex items-center gap-2 px-4 h-14 border-b border-sidebar-border", collapsed && "justify-center px-0")}>
        <div className="relative">
          <div className="size-8 rounded-lg gradient-ai grid place-items-center shadow-elev">
            <Sparkles className="size-4 text-white" strokeWidth={2.5} />
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full bg-success ring-2 ring-sidebar" />
        </div>
        {!collapsed && (
          <div className="leading-tight">
            <div className="font-display text-[15px] font-bold tracking-tight">ReconIQ</div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Close Intelligence</div>
          </div>
        )}
      </div>

      <nav className="px-2 py-3 space-y-4 overflow-y-auto h-[calc(100vh-3.5rem)] scrollbar-thin">
        {groups.map((g) => (
          <div key={g}>
            {!collapsed && (
              <div className="px-3 mb-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70 font-medium">{g}</div>
            )}
            <ul className="space-y-0.5">
              {visible.filter((i) => i.group === g).map((item) => {
                const active = pathname === item.to;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.comingSoon ? "/coming-soon" : item.to}
                      state={item.comingSoon ? { feature: item.label } : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                        collapsed && "justify-center px-0",
                      )}
                      title={collapsed ? item.label : undefined}
                    >
                      {active && (
                        <motion.span
                          layoutId="nav-active"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full gradient-ai"
                        />
                      )}
                      <item.icon className={cn("size-4 shrink-0", active && "text-foreground")} />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-ai/15 text-ai uppercase tracking-wider">
                              {item.badge}
                            </span>
                          )}
                          {item.comingSoon && (
                            <span className="text-[9px] text-muted-foreground/60 uppercase tracking-wider">Soon</span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
