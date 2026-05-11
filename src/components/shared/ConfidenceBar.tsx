import { cn } from "@/lib/utils";

export function ConfidenceBar({ value, className }: { value: number; className?: string }) {
  const tone =
    value >= 90 ? "from-emerald-500 to-teal-400" :
    value >= 75 ? "from-violet-500 to-blue-500" :
    value >= 60 ? "from-amber-500 to-orange-400" :
    "from-rose-500 to-red-400";
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative h-1.5 w-20 rounded-full bg-surface-3 overflow-hidden">
        <div
          className={cn("absolute inset-y-0 left-0 bg-gradient-to-r rounded-full", tone)}
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="font-mono text-[11px] tabular text-foreground/80 w-9 text-right">{value}%</span>
    </div>
  );
}
