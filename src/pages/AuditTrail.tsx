import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Download, Bot, User, Shield, Sparkles, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { useExceptions } from "@/lib/stores/exceptions";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const CAT_TONE: Record<string, string> = {
  match: "bg-ai/10 text-ai",
  exception: "bg-warning/10 text-warning",
  approval: "bg-success/10 text-success",
  upload: "bg-info/10 text-info",
  config: "bg-fuchsia-500/10 text-fuchsia-500",
  auth: "bg-muted text-muted-foreground",
};

export default function AuditTrail() {
  const audit = useExceptions((s) => s.audit);
  const [q, setQ] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = audit.filter((e) =>
    !q || e.action.toLowerCase().includes(q.toLowerCase()) || e.target.toLowerCase().includes(q.toLowerCase()) || e.actor.name.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="px-6 py-6 max-w-[1400px] mx-auto">
      <PageHeader
        eyebrow="Immutable · SOX-ready"
        title="Audit Trail"
        description="Every AI and human action, cryptographically chained and exportable for auditors."
        actions={<Button size="sm" variant="outline" className="gap-2" onClick={() => toast.success("Audit report exported (PDF)")}><Download className="size-3.5" />Export PDF</Button>}
      />

      <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
        <div className="p-3 border-b border-border flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search actor, action or target…" className="pl-8 h-8 w-72" />
          </div>
          <span className="ml-auto text-[11px] text-muted-foreground font-mono">{filtered.length} events</span>
        </div>

        <ul className="divide-y divide-border">
          {filtered.map((e, idx) => {
            const isOpen = expanded === e.id;
            const ActorIcon = e.actor.role === "ai" ? Bot : e.actor.role === "system" ? Shield : User;
            return (
              <motion.li key={e.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }} className="relative">
                <button onClick={() => setExpanded(isOpen ? null : e.id)} className="w-full text-left p-4 hover:bg-surface-2/60 transition-colors flex items-center gap-3">
                  <div className={cn("size-8 rounded-md grid place-items-center shrink-0", e.actor.role === "ai" ? "gradient-ai text-white" : "bg-surface-2 text-foreground")}>
                    <ActorIcon className="size-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-[13px]">
                      <span className="font-medium">{e.actor.name}</span>
                      <span className="text-muted-foreground">{e.action}</span>
                      <span className="font-mono text-[11.5px] text-muted-foreground">{e.target}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className={cn("px-1.5 py-0.5 rounded uppercase tracking-wider font-medium", CAT_TONE[e.category])}>{e.category}</span>
                      {e.entity && <span>· {e.entity}</span>}
                      <span>· {fmtDateTime(e.at)}</span>
                    </div>
                  </div>
                  <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                </button>
                {isOpen && (e.before || e.after) && (
                  <div className="px-4 pb-4 pl-15 grid grid-cols-2 gap-3">
                    <pre className="text-[11px] font-mono p-2.5 rounded bg-surface-2 border border-border overflow-x-auto">{JSON.stringify(e.before ?? {}, null, 2)}</pre>
                    <pre className="text-[11px] font-mono p-2.5 rounded bg-success/5 border border-success/30 overflow-x-auto">{JSON.stringify(e.after ?? {}, null, 2)}</pre>
                  </div>
                )}
              </motion.li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
