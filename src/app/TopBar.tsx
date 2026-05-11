import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sun, Moon, Bell, Search, ChevronDown, PanelLeft, Calendar, Building2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/stores/theme";
import { useRole, roleMeta, allRoles } from "@/lib/stores/role";
import { entities, currentPeriod } from "@/lib/mock/data";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function TopBar({ onToggleSidebar, onOpenCmdK }: { onToggleSidebar: () => void; onOpenCmdK: () => void }) {
  const { theme, toggle } = useTheme();
  const role = useRole((s) => s.role);
  const setRole = useRole((s) => s.setRole);
  const meta = roleMeta(role);
  const [entity, setEntity] = useState(entities[0]);

  return (
    <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/70 backdrop-blur-xl backdrop-saturate-150">
      <div className="h-full px-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" className="size-8" onClick={onToggleSidebar}>
          <PanelLeft className="size-4" />
        </Button>

        {/* Entity */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="h-9 px-3 rounded-md border border-border bg-surface-1 hover:bg-surface-2 flex items-center gap-2 text-sm transition-colors">
              <Building2 className="size-3.5 text-muted-foreground" />
              <span className="font-medium">{entity.flag} {entity.name}</span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">Switch entity</DropdownMenuLabel>
            {entities.map((e) => (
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

        {/* Period */}
        <button className="h-9 px-3 rounded-md border border-border bg-surface-1 hover:bg-surface-2 flex items-center gap-2 text-sm transition-colors">
          <Calendar className="size-3.5 text-muted-foreground" />
          <span className="font-medium">{currentPeriod} Close</span>
          <span className="text-[10px] font-semibold text-warning bg-warning/10 px-1.5 py-0.5 rounded">9d left</span>
        </button>

        {/* Search / cmdk */}
        <button
          onClick={onOpenCmdK}
          className="ml-2 flex-1 max-w-md h-9 px-3 rounded-md border border-border bg-surface-1/60 hover:bg-surface-2 transition-colors flex items-center gap-2 text-sm text-muted-foreground"
        >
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

        {/* Role switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="h-9 pl-1 pr-3 rounded-md border border-border bg-surface-1 hover:bg-surface-2 flex items-center gap-2 transition-colors">
              <span className={cn("size-7 rounded-md grid place-items-center text-[11px] font-semibold text-white bg-gradient-to-br", meta.tone)}>
                {meta.initials}
              </span>
              <div className="text-left leading-tight hidden sm:block">
                <div className="text-[12px] font-semibold">{meta.label}</div>
                <div className="text-[10px] text-muted-foreground">Demo persona</div>
              </div>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">Switch persona (demo)</DropdownMenuLabel>
            {allRoles.map((r) => {
              const m = roleMeta(r);
              return (
                <DropdownMenuItem
                  key={r}
                  onClick={() => {
                    setRole(r);
                    toast(`Now viewing as ${m.label}`, { description: "Permissions and dashboard updated." });
                  }}
                  className="gap-3"
                >
                  <span className={cn("size-7 rounded-md grid place-items-center text-[11px] font-semibold text-white bg-gradient-to-br", m.tone)}>
                    {m.initials}
                  </span>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{m.label}</div>
                    <div className="text-[11px] text-muted-foreground">{m.description}</div>
                  </div>
                  {role === r && <Check className="size-3.5 text-ai" />}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled className="text-[11px] text-muted-foreground">
              Real auth available in Phase 2
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
