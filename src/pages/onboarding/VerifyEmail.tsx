import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/app/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export default function VerifyEmail() {
  const { user, profile, refresh, signOut } = useAuth();
  const nav = useNavigate();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  // Auto-skip for users whose email is already verified by their identity provider (e.g. Google).
  useEffect(() => {
    if (!user || !profile) return;
    const providerVerified = !!user.email_confirmed_at || user.app_metadata?.provider === "google";
    if (providerVerified && !profile.email_verified_for_kyc) {
      (async () => {
        const { error } = await supabase.from("profiles").update({ email_verified_for_kyc: true }).eq("id", user.id);
        if (!error) { await refresh(); nav("/onboarding/kyc", { replace: true }); }
      })();
    }
  }, [user, profile, nav, refresh]);

  const send = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-verification-code", {});
      if (error) throw error;
      setSent(true);
      if (data?.devCode) toast.message(`Dev mode · code ${data.devCode}`, { description: "Email sending isn't configured yet — using on-screen code." });
      else toast.success("Code sent", { description: "Check your inbox for a 6-digit code." });
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  const verify = async () => {
    if (code.length !== 6) return;
    setBusy(true);
    try {
      const { error } = await supabase.functions.invoke("verify-code", { body: { code } });
      if (error) throw error;
      toast.success("Email verified");
      await refresh();
      nav("/onboarding/kyc", { replace: true });
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  if (!user || !profile) return null;

  return (
    <div className="min-h-screen grid place-items-center bg-background p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface-1 shadow-glass p-8">
        <div className="size-12 rounded-xl gradient-ai grid place-items-center shadow-elev mb-4"><Mail className="size-5 text-white" /></div>
        <h1 className="font-display text-2xl font-bold">Verify your email</h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Step 1 of 2 — we'll send a 6-digit code to <span className="text-foreground font-medium">{profile.email}</span>.
        </p>

        {!sent ? (
          <Button onClick={send} disabled={busy} className="w-full mt-6 gradient-ai text-white border-0 hover:opacity-90">
            {busy && <Loader2 className="size-4 animate-spin mr-2" />}Send verification code
          </Button>
        ) : (
          <div className="mt-6 space-y-3">
            <Label htmlFor="code" className="text-[12px]">Enter the 6-digit code</Label>
            <Input id="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" inputMode="numeric" className="font-mono text-center text-lg tracking-widest" maxLength={6} />
            <Button onClick={verify} disabled={busy || code.length !== 6} className="w-full gradient-ai text-white border-0 hover:opacity-90">
              {busy && <Loader2 className="size-4 animate-spin mr-2" />}<ShieldCheck className="size-4 mr-2" />Verify
            </Button>
            <button onClick={send} disabled={busy} className="w-full text-[12px] text-muted-foreground hover:text-foreground">Resend code</button>
          </div>
        )}

        <button onClick={signOut} className="text-[11px] text-muted-foreground hover:text-foreground mt-6 w-full text-center">Sign out</button>
      </div>
    </div>
  );
}
