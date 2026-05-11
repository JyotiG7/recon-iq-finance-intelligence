import { cn } from "@/lib/utils";

export function ConfidenceBadge({ value, className }: { value: number; className?: string }) {
  const tone =
    value >= 85 ? "text-success bg-success/10 border-success/20" :
    value >= 65 ? "text-ai bg-ai/10 border-ai/20" :
    value >= 45 ? "text-warning bg-warning/10 border-warning/20" :
    "text-danger bg-danger/10 border-danger/20";
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase tracking-wider", tone, className)}>
      <span className="size-1.5 rounded-full bg-current" />
      {value}% confidence
    </span>
  );
}
