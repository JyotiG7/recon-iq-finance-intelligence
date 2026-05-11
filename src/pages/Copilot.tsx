import { CopilotChat } from "@/components/copilot/CopilotChat";
import { PageHeader } from "@/components/shared/PageHeader";
import { Sparkles } from "lucide-react";

export default function Copilot() {
  return (
    <div className="px-6 py-6 max-w-[1200px] mx-auto h-[calc(100vh-3.5rem)] flex flex-col">
      <PageHeader
        eyebrow="AI · Live operational context"
        title="Finance Copilot"
        description="Conversational financial intelligence grounded in your close, reconciliations, and exceptions."
        actions={
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Sparkles className="size-3 text-ai" />
            Powered by ReconIQ AI
          </span>
        }
      />
      <div className="flex-1 min-h-0 rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
        <CopilotChat variant="page" />
      </div>
    </div>
  );
}
