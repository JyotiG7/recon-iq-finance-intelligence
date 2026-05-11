import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";

export default function AuthCallback() {
  const nav = useNavigate();
  useEffect(() => {
    // supabase-js auto-handles the hash; just bounce home
    const t = setTimeout(() => nav("/app", { replace: true }), 200);
    return () => clearTimeout(t);
  }, [nav]);
  return (
    <div className="min-h-screen grid place-items-center text-muted-foreground text-sm">
      <div className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" />Signing you in…</div>
    </div>
  );
}
