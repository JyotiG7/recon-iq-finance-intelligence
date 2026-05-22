import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import reconiqLogo from "@/assets/reconiq-logo-full.png";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles, Loader2 } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { toast } from "sonner";

export default function AuthPage() {
  const nav = useNavigate();
  const loc = useLocation();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [busy, setBusy] = useState(false);

  const redirectTo = `${window.location.origin}/auth/callback`;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: redirectTo, data: { full_name: fullName, organization_name: orgName || `${fullName || email.split("@")[0]}'s Workspace` } },
        });
        if (error) throw error;
        toast.success("Account created", { description: "Check your inbox if email confirmation is required." });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      const pending = sessionStorage.getItem("pendingInvite");
      if (pending) { sessionStorage.removeItem("pendingInvite"); nav(`/invite/${pending}`, { replace: true }); return; }
      const dest = (loc.state as { from?: string } | null)?.from;
      // Route through callback so onboarding gating (verify-email / KYC) is applied consistently.
      nav(`/auth/callback${dest ? `?from=${encodeURIComponent(dest)}` : ""}`, { replace: true });
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  };

  const google = async () => {
    setBusy(true);
    try {
      const dest = (loc.state as { from?: string } | null)?.from;
      const redirect_uri = `${window.location.origin}/auth/callback${dest ? `?from=${encodeURIComponent(dest)}` : ""}`;
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri });
      if (result.error) throw result.error;
      if (result.redirected) return; // browser is redirecting to Google
      // Token-flow path: forward to callback so onboarding gating applies.
      nav(`/auth/callback${dest ? `?from=${encodeURIComponent(dest)}` : ""}`, { replace: true });
    } catch (e) { toast.error((e as Error).message); setBusy(false); }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      <div className="hidden lg:flex relative overflow-hidden bg-surface-1 border-r border-border">
        <div className="absolute inset-0 gradient-ai opacity-20" />
        <div className="absolute -top-32 -left-32 size-[480px] rounded-full bg-ai/30 blur-3xl" />
        <div className="absolute bottom-0 right-0 size-[420px] rounded-full bg-primary/30 blur-3xl" />
        <div className="relative z-10 p-12 flex flex-col justify-between w-full">
          <div className="flex items-center">
            <img src={reconiqLogo} alt="ReconIQ — Financial Operations Intelligence" className="h-12 w-auto object-contain" />
          </div>
          <div>
            <div className="font-display text-3xl font-bold leading-tight max-w-md">
              Close the books with AI-grade certainty.
            </div>
            <p className="text-muted-foreground mt-3 max-w-md text-sm">
              Auto-match thousands of transactions, resolve exceptions in minutes, and ship CFO-ready reports without leaving the platform.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-4 text-[12px]">
              {[
                ["97.4%", "auto-match rate"],
                ["6 min", "median exception"],
                ["SOC 2", "audit-ready"],
              ].map(([v, l]) => (
                <div key={l} className="rounded-lg border border-border bg-surface-2/40 backdrop-blur p-3">
                  <div className="font-mono font-semibold">{v}</div>
                  <div className="text-muted-foreground mt-0.5">{l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="relative flex items-center justify-center p-6">
        <div className="absolute top-4 right-4"><ThemeToggle /></div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <div className="rounded-2xl border border-border bg-surface-1 shadow-glass p-8">
            <div className="flex items-center mb-3 lg:hidden">
              <img src={reconiqLogo} alt="ReconIQ" className="h-9 w-auto object-contain" />
            </div>
            <h1 className="font-display text-2xl font-bold">{mode === "signup" ? "Create your workspace" : "Sign in"}</h1>
            <p className="text-[13px] text-muted-foreground mt-1">
              {mode === "signup" ? "Start a 14-day evaluation. No credit card required." : "Welcome back."}
            </p>

            <Button onClick={google} disabled={busy} variant="outline" className="w-full mt-6 gap-2">
              <GoogleIcon /> Continue with Google
            </Button>
            <div className="flex items-center gap-3 my-4 text-[11px] uppercase tracking-wider text-muted-foreground">
              <div className="h-px flex-1 bg-border" />or<div className="h-px flex-1 bg-border" />
            </div>

            <form onSubmit={onSubmit} className="space-y-3">
              {mode === "signup" && (
                <>
                  <div>
                    <Label htmlFor="name" className="text-[12px]">Full name</Label>
                    <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Priya Mehta" />
                  </div>
                  <div>
                    <Label htmlFor="org" className="text-[12px]">Organization name</Label>
                    <Input id="org" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Acme Finance" />
                  </div>
                </>
              )}
              <div>
                <Label htmlFor="email" className="text-[12px]">Work email</Label>
                <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@company.com" />
              </div>
              <div>
                <Label htmlFor="password" className="text-[12px]">Password</Label>
                <Input id="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
              </div>
              <Button type="submit" disabled={busy} className="w-full gradient-ai text-white border-0 hover:opacity-90 mt-2">
                {busy && <Loader2 className="size-4 animate-spin mr-2" />}
                {mode === "signup" ? "Create workspace" : "Sign in"}
              </Button>
            </form>

            <button type="button" onClick={() => setMode(mode === "signup" ? "signin" : "signup")} className="text-[12px] text-muted-foreground hover:text-foreground mt-4 w-full text-center">
              {mode === "signup" ? "Already have an account? Sign in" : "New to ReconIQ? Create a workspace"}
            </button>
          </div>
          <div className="text-[11px] text-muted-foreground text-center mt-4">
            By continuing you agree to our terms and acknowledge our privacy policy.
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  // allow-raw-token: Google brand mark requires exact brand hex colors
  return (
    <svg className="size-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.55c2.08-1.91 3.29-4.74 3.29-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.55-2.76c-.98.66-2.24 1.06-3.73 1.06-2.87 0-5.3-1.94-6.16-4.55H2.18v2.85A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.85z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.07.56 4.21 1.64l3.15-3.15C17.46 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.85C6.7 7.32 9.13 5.38 12 5.38z"/></svg>
  );
}
  );
}
