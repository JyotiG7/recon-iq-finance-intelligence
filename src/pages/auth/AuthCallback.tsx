import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";

export default function AuthCallback() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  useEffect(() => {
    // supabase-js auto-handles the hash; give it a tick then route the user
    const t = setTimeout(() => {
      const pending = sessionStorage.getItem("pendingInvite");
      if (pending) {
        sessionStorage.removeItem("pendingInvite");
        nav(`/invite/${pending}`, { replace: true });
        return;
      }
      const from = params.get("from");
      nav(from || "/app", { replace: true });
    }, 200);
    return () => clearTimeout(t);
  }, [nav, params]);
  return (
    <div className="min-h-screen grid place-items-center text-muted-foreground text-sm">
      <div className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" />Signing you in…</div>
    </div>
  );
}
