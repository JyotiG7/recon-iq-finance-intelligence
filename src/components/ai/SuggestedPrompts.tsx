import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function SuggestedPrompts({
  prompts,
  onPick,
  className,
}: {
  prompts: { label: string; prompt: string }[];
  onPick: (prompt: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {prompts.map((p) => (
        <button
          key={p.label}
          onClick={() => onPick(p.prompt)}
          className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 hover:bg-surface-3 hover:border-ai/40 px-2.5 py-1 text-[11.5px] text-foreground/80 hover:text-foreground transition-colors"
        >
          <Sparkles className="size-3 text-ai/70 group-hover:text-ai transition-colors" />
          {p.label}
        </button>
      ))}
    </div>
  );
}
