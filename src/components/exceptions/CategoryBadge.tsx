import { cn } from "@/lib/utils";
import { CATEGORY_META, type ExceptionCategory } from "@/lib/exceptions/classify";

export function CategoryBadge({
  category,
  size = "sm",
  className,
}: {
  category: ExceptionCategory;
  size?: "xs" | "sm";
  className?: string;
}) {
  const meta = CATEGORY_META[category];
  const Icon = meta.icon;
  const pad = size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]";
  const iconSize = size === "xs" ? "size-2.5" : "size-3";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border font-medium",
        pad,
        meta.cls,
        className,
      )}
      title={meta.description}
    >
      <Icon className={iconSize} />
      {meta.short}
    </span>
  );
}
