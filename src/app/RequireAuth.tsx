import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { Loader2 } from "lucide-react";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loading, session, profile, org, isSuperAdmin } = useAuth();
  const loc = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-muted-foreground">
        <div className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" />Loading workspace…</div>
      </div>
    );
  }
  if (!session) return <Navigate to="/auth" replace state={{ from: loc.pathname }} />;
  if (!profile) return <div className="min-h-screen grid place-items-center text-muted-foreground text-sm">Setting up your workspace…</div>;
  if (!isSuperAdmin) {
    if (!profile.email_verified_for_kyc && loc.pathname !== "/onboarding/verify-email") {
      return <Navigate to="/onboarding/verify-email" replace />;
    }
    if (profile.email_verified_for_kyc && org && (org.kyc_status === "unsubmitted" || org.kyc_status === "rejected") && loc.pathname !== "/onboarding/kyc") {
      return <Navigate to="/onboarding/kyc" replace />;
    }
  }
  return <>{children}</>;
}
