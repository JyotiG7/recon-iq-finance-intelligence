import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sun, Moon, Bell, Search, ChevronDown, PanelLeft, Calendar, Building2, Check, LogOut, Users, ShieldCheck, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/stores/theme";
import { useRole, roleMeta, allRoles } from "@/lib/stores/role";
import { useAuth } from "./AuthProvider";
import { entities } from "@/lib/mock/data";
import { useOrgMetadata, periodLOV } from "@/lib/stores/orgMetadata";

// Derive the close-period label + days remaining from a configured end date,
// or fall back to the end of the current month when none is set.
function getClosePeriod(closePeriodEnd?: string) {
  const now = new Date();
  // The close label always reflects the period currently being closed
  // (i.e. the current calendar month), not the deadline date.
  const label = now.toLocaleString("en-US", { month: "short", year: "numeric" });
  const end = closePeriodEnd
    ? new Date(`${closePeriodEnd}T23:59:59`)
    : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const daysLeft = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  return { label, daysLeft, configured: !!closePeriodEnd };
}
import { useDemoMode } from "@/lib/useDemoMode";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

export function TopBar({ onToggleSidebar, onOpenCmdK }: { onToggleSidebar: () => void; onOpenCmdK: () => void }) {
  const { theme, toggle } = useTheme();
  const role = useRole((s) => s.role);
  const setRole = useRole((s) => s.setRole);
  const meta = roleMeta(role);
  const [entity, setEntity] = useState(entities[0]);
  const { user, profile, org, membership, isSuperAdmin, signOut } = useAuth();
  const isDemo = useDemoMode();
  const visibleEntities = isDemo ? entities : [];
  const orgExtras = useOrgMetadata((s) => s.get(org?.id));
  const setOrgExtras = useOrgMetadata((s) => s.set);
  const close = getClosePeriod(orgExtras.closePeriodEnd);
  const showClose = true;
  const nav = useNavigate();

  // Map real membership role → demo persona for permission-aware sidebar
  useEffect(() => {
    if (!membership) return;
    const map: Record<string, typeof role> = { owner: "controller", admin: "controller", member: "analyst", viewer: "auditor" };
    const target = map[membership.role];
    if (target && target !== role) setRole(target);
  }, [membership?.role]);

  const initials = (profile?.full_name || profile?.email || "U").split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const kyc = org?.kyc_status;

  return (
    <header className="sticky top-0 z-20 h-14 border-b border-border bg-background">
      <div className="h-full px-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" className="size-8" onClick={onToggleSidebar}>
          <PanelLeft className="size-4" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="h-9 px-3 rounded-md border border-border bg-surface-1 hover:bg-surface-2 flex items-center gap-2 text-sm transition-colors">
              <Building2 className="size-3.5 text-muted-foreground" />
              <span className="font-medium truncate max-w-[160px]">{org?.name ?? (isDemo ? entity.name : "Select organization")}</span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">Entities</DropdownMenuLabel>
            {visibleEntities.length === 0 ? (
              <div className="px-2 py-3 text-[12px] text-muted-foreground">No entities yet.</div>
            ) : visibleEntities.map((e) => (
              <DropdownMenuItem key={e.code} onClick={() => setEntity(e)} className="gap-2">
                <span>{e.flag}</span>
                <div className="flex-1">
                  <div className="text-sm font-medium">{e.name}</div>
                  <div className="text-[11px] text-muted-foreground">{e.region} · {e.currency}</div>
                </div>
                {entity.code === e.code && <Check className="size-3.5 text-ai" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {showClose && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="h-9 px-3 rounded-md border border-border bg-surface-1 hover:bg-surface-2 flex items-center gap-2 text-sm transition-colors"
                title="Switch close period"
              >
                <Calendar className="size-3.5 text-muted-foreground" />
                <span className="font-medium">{close.label} Close</span>
                <span className={cn(
                  "text-[10px] font-semibold px-1.5 py-0.5 rounded",
                  close.daysLeft <= 3 ? "text-danger bg-danger/10" : "text-warning bg-warning/10",
                )}>{close.daysLeft}d left</span>
                <ChevronDown className="size-3 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel>Close period</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {periodLOV().map((p) => {
                const d = new Date(`${p} 01`);
                const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
                const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
                const active = close.label === p;
                return (
                  <DropdownMenuItem
                    key={p}
                    className="gap-2"
                    onClick={() => {
                      if (!org?.id) {
                        toast.error("Select an organization first");
                        return;
                      }
                      setOrgExtras(org.id, { closePeriodEnd: iso });
                      toast.success(`Close period set to ${p}`);
                    }}
                  >
                    <span className="flex-1 text-sm">{p}</span>
                    {active && <Check className="size-3.5 text-ai" />}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => nav("/organizations")} className="text-xs text-muted-foreground">
                Manage in organization settings…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {isSuperAdmin && (
          <span className="hidden md:inline-flex items-center gap-1.5 h-7 px-2 rounded-md border border-ai/40 bg-ai/10 text-ai text-[11px] font-semibold">
            <ShieldCheck className="size-3" />Super Admin
          </span>
        )}

        {kyc && kyc !== "verified" && !isSuperAdmin && (
          <span className={cn(
            "hidden md:inline-flex items-center gap-1.5 h-7 px-2 rounded-md border text-[11px] font-medium",
            kyc === "pending" ? "border-warning/30 bg-warning/5 text-warning" : "border-danger/30 bg-danger/5 text-danger",
          )}>
            <ShieldCheck className="size-3" />KYC {kyc}
          </span>
        )}

        <button onClick={onOpenCmdK} className="ml-2 flex-1 max-w-md h-9 px-3 rounded-md border border-border bg-surface-1/60 hover:bg-surface-2 transition-colors flex items-center gap-2 text-sm text-muted-foreground">
          <Search className="size-3.5" />
          <span>Jump to recon, exception, action…</span>
          <kbd className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-3 border border-border text-foreground/70">⌘K</kbd>
        </button>

        <div className="flex-1" />

        <Button variant="ghost" size="icon" className="size-8 relative" onClick={() => toast("3 new alerts in your queue")}>
          <Bell className="size-4" />
          <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-danger" />
        </Button>

        <Button variant="ghost" size="icon" className="size-8" onClick={toggle} title="Toggle theme">
          <AnimatePresence mode="wait" initial={false}>
            {theme === "dark" ? (
              <motion.span key="m" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
                <Moon className="size-4" />
              </motion.span>
            ) : (
              <motion.span key="s" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
                <Sun className="size-4" />
              </motion.span>
            )}
          </AnimatePresence>
        </Button>

        {/* Account menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="h-9 pl-1 pr-3 rounded-md border border-border bg-surface-1 hover:bg-surface-2 flex items-center gap-2 transition-colors">
              <span className={cn("size-7 rounded-md grid place-items-center text-[11px] font-semibold text-white bg-gradient-to-br", meta.tone)}>
                {initials}
              </span>
              <div className="text-left leading-tight hidden sm:block">
                <div className="text-[12px] font-semibold truncate max-w-[120px]">{profile?.full_name || profile?.email || "Account"}</div>
                <div className="text-[10px] text-muted-foreground capitalize">{membership?.role ?? "member"}</div>
              </div>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="text-[11px]">
              <div className="text-foreground font-medium">{profile?.full_name || "—"}</div>
              <div className="text-muted-foreground">{profile?.email}</div>
              <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{org?.name} · {membership?.role}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => nav("/organizations")} className="gap-2"><Building2 className="size-3.5" />Manage organizations</DropdownMenuItem>
            <DropdownMenuItem onClick={() => nav("/team")} className="gap-2"><Users className="size-3.5" />Team & invitations</DropdownMenuItem>
            <DropdownMenuItem onClick={() => nav("/settings")} className="gap-2"><ShieldCheck className="size-3.5" />Workspace settings</DropdownMenuItem>
            {import.meta.env.DEV && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"><FlaskConical className="size-3" />Dev · persona</DropdownMenuLabel>
                {allRoles.map((r) => {
                  const m = roleMeta(r);
                  return (
                    <DropdownMenuItem key={r} onClick={() => setRole(r)} className="gap-2 text-[12px]">
                      <span className={cn("size-5 rounded grid place-items-center text-[9px] font-semibold text-white bg-gradient-to-br", m.tone)}>{m.initials}</span>
                      {m.label}{role === r && <Check className="size-3 text-ai ml-auto" />}
                    </DropdownMenuItem>
                  );
                })}
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={async () => { await signOut(); nav("/auth"); }} className="gap-2 text-danger"><LogOut className="size-3.5" />Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
