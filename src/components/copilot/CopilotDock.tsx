import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X, Maximize2 } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useCopilot } from "@/lib/stores/copilot";
import { CopilotChat } from "./CopilotChat";
import { AiPulse } from "@/components/ai/AiPulse";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CopilotDock() {
  const open = useCopilot((s) => s.open);
  const setOpen = useCopilot((s) => s.setOpen);
  const toggle = useCopilot((s) => s.toggle);
  const { pathname } = useLocation();

  // Hide dock on the dedicated /copilot page
  const onCopilotPage = pathname === "/copilot";

  // Keyboard shortcut: mod+i
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "i") {
        e.preventDefault();
        toggle();
      }
      if (e.key === "Escape" && open) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen, toggle]);

  if (onCopilotPage) return null;

  return (
    <>
      {/* Floating button */}
      <AnimatePresence>
        {!open && (
          <motion.button
            initial={{ opacity: 0, scale: 0.85, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 12 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            onClick={() => setOpen(true)}
            className="fixed bottom-5 right-5 z-50 group"
            title="Open Copilot (⌘I)"
          >
            <span className="absolute inset-0 rounded-full gradient-ai blur-xl opacity-50 group-hover:opacity-80 transition-opacity" />
            <span className="relative inline-flex items-center gap-2 rounded-full gradient-ai pl-3 pr-4 py-2.5 shadow-elev border border-white/10">
              <span className="grid place-items-center">
                <Sparkles className="size-4 text-white" />
              </span>
              <span className="text-white text-[13px] font-medium">Copilot</span>
              <span className="hidden sm:inline-flex items-center gap-1 ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono text-white/90">⌘I</span>
            </span>
            <span className="absolute -top-1 -right-1">
              <AiPulse size={9} />
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Backdrop */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-background/40 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>

      {/* Side panel */}
      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ x: "100%", opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0.5 }}
            transition={{ type: "spring", stiffness: 280, damping: 32 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[460px] border-l border-border shadow-elev flex flex-col"
          >
            <div className="absolute top-3 right-3 z-10 flex items-center gap-1">
              <Link to="/copilot" onClick={() => setOpen(false)}>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="Open full page">
                  <Maximize2 className="size-3.5" />
                </Button>
              </Link>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setOpen(false)} title="Close (Esc)">
                <X className="size-3.5" />
              </Button>
            </div>
            <CopilotChat variant="dock" />
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
