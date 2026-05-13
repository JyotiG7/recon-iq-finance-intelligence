import { Brain, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { LearningInsight } from "@/lib/recon/learning";

export function LearnedBadge({
  insight,
  className,
  size = "xs",
}: {
  insight: LearningInsight;
  className?: string;
  size?: "xs" | "sm";
}) {
  if (!insight.message) return null;
  const padCls = size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]";
  const icon = size === "xs" ? "size-2.5" : "size-3";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded border font-medium",
            "border-ai/30 bg-ai/10 text-ai",
            padCls,
            className,
          )}
        >
          <Brain className={icon} />
          <span>Learned from past matches</span>
          {insight.repeatCount > 0 && (
            <span className="font-mono opacity-80">×{insight.repeatCount + 1}</span>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[280px]">
        <div className="text-[11px] font-semibold mb-0.5 flex items-center gap-1">
          <Sparkles className="size-3" />Learning layer
        </div>
        <div className="text-[11px] text-muted-foreground">{insight.message}</div>
      </TooltipContent>
    </Tooltip>
  );
}
