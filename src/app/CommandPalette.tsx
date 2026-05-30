import { useNavigate } from "react-router-dom";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { LayoutDashboard, GitMerge, AlertTriangle, Upload, ListChecks, ShieldCheck, Settings, Sparkles, Sun, Moon, UserCog } from "lucide-react";
import { useTheme } from "@/lib/stores/theme";
import { useRole, allRoles, roleMeta } from "@/lib/stores/role";
import { reconciliations, exceptions } from "@/lib/mock/data";
import { useDemoMode } from "@/lib/useDemoMode";
import { toast } from "sonner";

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const toggleTheme = useTheme((s) => s.toggle);
  const setRole = useRole((s) => s.setRole);
  const isDemo = useDemoMode();

  const go = (path: string) => { onOpenChange(false); navigate(path); };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 max-w-2xl overflow-hidden border-border shadow-elev">
        <Command className="bg-popover">
          <CommandInput placeholder="Type a command, recon ID, or exception…" />
          <CommandList className="max-h-[420px]">
            <CommandEmpty>No results.</CommandEmpty>
            <CommandGroup heading="Navigate">
              <CommandItem onSelect={() => go("/")}><LayoutDashboard className="size-4" />Close Dashboard <kbd className="ml-auto text-[10px] text-muted-foreground">g d</kbd></CommandItem>
              <CommandItem onSelect={() => go("/reconciliations")}><ListChecks className="size-4" />Reconciliations <kbd className="ml-auto text-[10px] text-muted-foreground">g r</kbd></CommandItem>
              <CommandItem onSelect={() => go("/engine")}><GitMerge className="size-4" />AI Match Engine</CommandItem>
              <CommandItem onSelect={() => go("/exceptions")}><AlertTriangle className="size-4" />Exceptions <kbd className="ml-auto text-[10px] text-muted-foreground">g e</kbd></CommandItem>
              <CommandItem onSelect={() => go("/upload")}><Upload className="size-4" />Smart Upload <kbd className="ml-auto text-[10px] text-muted-foreground">g u</kbd></CommandItem>
              <CommandItem onSelect={() => go("/audit")}><ShieldCheck className="size-4" />Audit Trail</CommandItem>
              <CommandItem onSelect={() => go("/settings")}><Settings className="size-4" />Settings</CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Actions">
              <CommandItem onSelect={() => { onOpenChange(false); toggleTheme(); }}><Sun className="size-4" /><Moon className="size-4 -ml-2" />Toggle theme <kbd className="ml-auto text-[10px] text-muted-foreground">t</kbd></CommandItem>
              <CommandItem onSelect={() => { onOpenChange(false); toast("AI auto-match queued"); }}><Sparkles className="size-4" />Run AI auto-match on current period</CommandItem>
              <CommandItem onSelect={() => { onOpenChange(false); toast("Audit report exporting…"); }}><ShieldCheck className="size-4" />Export audit report (PDF)</CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Switch persona">
              {allRoles.map((r) => {
                const m = roleMeta(r);
                return (
                  <CommandItem key={r} onSelect={() => { setRole(r); onOpenChange(false); toast(`Now viewing as ${m.label}`); }}>
                    <UserCog className="size-4" />Switch to {m.label}
                  </CommandItem>
                );
              })}
            </CommandGroup>
            <CommandSeparator />
            {isDemo && (
              <>
                <CommandGroup heading="Reconciliations">
                  {reconciliations.slice(0, 6).map((r) => (
                    <CommandItem key={r.id} onSelect={() => go("/engine")}>
                      <GitMerge className="size-4" />
                      <span>{r.id}</span>
                      <span className="text-muted-foreground">— {r.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandSeparator />
                <CommandGroup heading="Exceptions">
                  {exceptions.slice(0, 5).map((e) => (
                    <CommandItem key={e.id} onSelect={() => go("/exceptions")}>
                      <AlertTriangle className="size-4" />
                      <span>{e.id}</span>
                      <span className="text-muted-foreground">— {e.title}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
