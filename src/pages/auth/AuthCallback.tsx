import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth, resolveOnboardingDest } from "@/app/AuthProvider";

export default function AuthCallback() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { loading, session, profile, org } = useAuth();

  useEffect(() => {
    if (loading) return;

    // Invite deep-link takes priority
    const pending = sessionStorage.getItem("pendingInvite");
    if (pending) {
      sessionStorage.removeItem("pendingInvite");
      nav(`/invite/${pending}`, { replace: true });
      return;
    }

    if (!session) {
      nav("/auth", { replace: true });
      return;
    }

    const from = params.get("from");
    nav(resolveOnboardingDest(profile, org, from), { replace: true });
  }, [loading, session, profile, org, params, nav]);

  return (
    <div className="min-h-screen grid place-items-center text-muted-foreground text-sm">
      <div className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" />Signing you in…</div>
    </div>
  );
}
