import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/app/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const COUNTRIES = ["United States", "United Kingdom", "Canada", "Germany", "France", "Netherlands", "India", "Singapore", "Australia", "Other"];
const TYPES = ["LLC", "Corporation", "Partnership", "Sole proprietor", "Nonprofit", "Other"];

export default function KycForm() {
  const { user, profile, org, refresh, signOut } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    legal_name: org?.name ?? "",
    country: "United States",
    business_email_domain: profile?.email?.split("@")[1] ?? "",
    business_type: "LLC",
    tax_id: "",
    description: "",
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.functions.invoke("submit-kyc", { body: form });
      if (error) throw error;
      toast.success("KYC submitted", { description: "Your workspace is now verified." });
      await refresh();
      nav("/app", { replace: true });
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen grid place-items-center bg-background p-6">
      <div className="w-full max-w-xl rounded-2xl border border-border bg-surface-1 shadow-glass p-8">
        <div className="size-12 rounded-xl gradient-ai grid place-items-center shadow-elev mb-4"><ShieldCheck className="size-5 text-white" /></div>
        <h1 className="font-display text-2xl font-bold">Verify your business</h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Step 2 of 2 — confirm a few details about your organization to unlock reconciliation features.
        </p>

        <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
          <div className="sm:col-span-2">
            <Label className="text-[12px]">Legal company name</Label>
            <Input value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} required maxLength={120} />
          </div>
          <div>
            <Label className="text-[12px]">Country</Label>
            <Select value={form.country} onValueChange={(v) => setForm({ ...form, country: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{COUNTRIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[12px]">Business type</Label>
            <Select value={form.business_type} onValueChange={(v) => setForm({ ...form, business_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TYPES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[12px]">Business email domain</Label>
            <Input value={form.business_email_domain} onChange={(e) => setForm({ ...form, business_email_domain: e.target.value })} required placeholder="acme.com" />
          </div>
          <div>
            <Label className="text-[12px]">Tax ID <span className="text-muted-foreground">(optional)</span></Label>
            <Input value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} maxLength={32} />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[12px]">What does your team reconcile?</Label>
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={400} rows={3} placeholder="e.g. AR sub-ledger vs bank statements across 4 EU entities." />
          </div>
          <Button type="submit" disabled={busy} className="sm:col-span-2 gradient-ai text-white border-0 hover:opacity-90 mt-2">
            {busy && <Loader2 className="size-4 animate-spin mr-2" />}Submit & continue
          </Button>
        </form>

        <button onClick={signOut} className="text-[11px] text-muted-foreground hover:text-foreground mt-6 w-full text-center">Sign out</button>
      </div>
    </div>
  );
}
