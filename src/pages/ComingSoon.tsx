import { useLocation, Link } from "react-router-dom";
import { Sparkles, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ComingSoon() {
  const loc = useLocation() as { state?: { feature?: string } };
  const feature = loc.state?.feature ?? "This module";

  return (
    <div className="min-h-[70vh] grid place-items-center px-6">
      <div className="text-center max-w-md">
        <div className="size-16 rounded-2xl gradient-ai grid place-items-center mx-auto mb-5 shadow-elev pulse-ring">
          <Sparkles className="size-7 text-white" />
        </div>
        <div className="text-[11px] uppercase tracking-[0.14em] text-ai font-semibold mb-2">Phase 2</div>
        <h1 className="font-display text-2xl font-bold tracking-tight">{feature} is coming soon</h1>
        <p className="text-sm text-muted-foreground mt-2">
          We're shipping the close & reconciliation core first. AI Copilot, ERP sync, Risk Intelligence and Reports are on the roadmap.
        </p>
        <Button asChild variant="outline" size="sm" className="mt-5 gap-2"><Link to="/app"><ArrowLeft className="size-3.5" />Back to dashboard</Link></Button>
      </div>
    </div>
  );
}
