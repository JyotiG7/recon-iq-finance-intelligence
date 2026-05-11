import { cn } from "@/lib/utils";

export function AiPulse({ className, size = 8 }: { className?: string; size?: number }) {
  return (
    <span className={cn("relative inline-flex", className)} style={{ width: size, height: size }}>
      <span className="absolute inset-0 rounded-full bg-ai/60 pulse-ring" />
      <span className="relative inline-flex rounded-full gradient-ai" style={{ width: size, height: size }} />
    </span>
  );
}
