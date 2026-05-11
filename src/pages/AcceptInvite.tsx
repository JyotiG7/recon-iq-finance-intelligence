import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

interface Inv { id: string; email: string; role: string; organization_id: string; expires_at: string; accepted_at: string | null; org_name?: string; }

export default function AcceptInvite() {
  const { token } = useParams();
  const nav = useNavigate();
  const [inv, setInv] = useState<Inv | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.functions.invoke("get-invite", { body: { token } });
      if (error || !data?.invite) { toast.error("Invitation not found or expired"); setLoading(false); return; }
      setInv(data.invite); setLoading(false);
    })();
  }, [token]);

  const accept = async () => {
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        // Bounce to /auth, return after sign-in
        sessionStorage.setItem("pendingInvite", token!);
        nav("/auth", { replace: true });
        return;
      }
      const { error } = await supabase.functions.invoke("accept-invite", { body: { token } });
      if (error) throw error;
      toast.success("Joined the workspace");
      window.location.href = "/";
    } catch (e) { toast.error((e as Error).message); setBusy(false); }
  };

  if (loading) return <div className="min-h-screen grid place-items-center text-muted-foreground"><Loader2 className="size-4 animate-spin" /></div>;
  if (!inv) return <div className="min-h-screen grid place-items-center text-sm text-muted-foreground p-6 text-center">This invitation is invalid, expired, or has already been used.</div>;

  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface-1 shadow-glass p-8 text-center">
        <div className="size-12 rounded-xl gradient-ai grid place-items-center shadow-elev mx-auto mb-4"><Sparkles className="size-5 text-white" /></div>
        <h1 className="font-display text-2xl font-bold">You're invited</h1>
        <p className="text-[13px] text-muted-foreground mt-2">
          Join <span className="text-foreground font-medium">{inv.org_name ?? "this workspace"}</span> on ReconIQ as <span className="text-foreground font-medium">{inv.role}</span>.
        </p>
        <Button onClick={accept} disabled={busy} className="w-full mt-6 gradient-ai text-white border-0 hover:opacity-90">
          {busy && <Loader2 className="size-4 animate-spin mr-2" />}Accept invitation
        </Button>
        <div className="text-[11px] text-muted-foreground mt-3">Invited email: {inv.email}</div>
      </div>
    </div>
  );
}
