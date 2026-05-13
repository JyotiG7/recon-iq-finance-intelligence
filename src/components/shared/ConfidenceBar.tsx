import { cn } from "@/lib/utils";
import { trustFromConfidence } from "@/lib/recon/trust";

export function ConfidenceBar({
  value,
  className,
  showTier = true,
}: {
  value: number;
  className?: string;
  showTier?: boolean;
}) {
  const meta = trustFromConfidence(value);
  const fill =
    meta.tone === "success" ? "bg-success" :
    meta.tone === "warning" ? "bg-warning" :
    "bg-danger";
  const text =
    meta.tone === "success" ? "text-success" :
    meta.tone === "warning" ? "text-warning" :
    "text-danger";
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative h-1.5 w-20 rounded-full bg-surface-3 overflow-hidden">
        <div className={cn("absolute inset-y-0 left-0 rounded-full", fill)} style={{ width: `${value}%` }} />
      </div>
      <span className={cn("font-mono text-[11px] tabular w-9 text-right", text)}>{value}%</span>
      {showTier && (
        <span
          aria-label={`${meta.label} tier`}
          className={cn(
            "hidden sm:inline-flex text-[10px] font-medium px-1.5 py-0.5 rounded uppercase tracking-wider",
            meta.cls,
          )}
        >
          {meta.tier}
        </span>
      )}
    </div>
  );
}
