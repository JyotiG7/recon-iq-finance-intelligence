import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

const TEAM_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;

const schema = z.object({
  work_email: z.string().trim().toLowerCase().email("Enter a valid work email").max(255),
  company: z.string().trim().min(1, "Company is required").max(200),
  team_size: z.enum(TEAM_SIZES, { errorMap: () => ({ message: "Select a team size" }) }),
  name: z.string().trim().max(120).optional().or(z.literal("")),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
});

type Props = { open: boolean; onOpenChange: (o: boolean) => void };

export function BookDemoModal({ open, onOpenChange }: Props) {
  const [form, setForm] = useState({ work_email: "", company: "", team_size: "", name: "", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  function reset() {
    setForm({ work_email: "", company: "", team_size: "", name: "", message: "" });
    setErrors({});
    setSuccess(false);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const f: Record<string, string> = {};
      for (const issue of parsed.error.issues) f[issue.path[0] as string] = issue.message;
      setErrors(f);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("submit-demo-request", {
        body: parsed.data,
      });
      if (error) {
        const fields = (data as { fields?: Record<string, string> } | null)?.fields;
        if (fields) setErrors(fields);
        throw error;
      }
      setSuccess(true);
      toast({ title: "Demo request received", description: "Our team will reach out within one business day." });
    } catch (err) {
      console.error(err);
      toast({ title: "Couldn't submit", description: "Please try again in a moment.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setTimeout(reset, 200);
      }}
    >
      <DialogContent className="sm:max-w-lg border-border/70 bg-surface-1">
        {success ? (
          <div className="py-6 text-center">
            <div className="mx-auto size-12 rounded-full bg-success/15 grid place-items-center">
              <CheckCircle2 className="size-6 text-success" />
            </div>
            <DialogTitle className="mt-4 font-display text-2xl">You're on the list</DialogTitle>
            <DialogDescription className="mt-2">
              Thanks — our solutions team will reach out within one business day to schedule your working session.
            </DialogDescription>
            <Button className="mt-6 gradient-ai text-white border-0" onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border/70 bg-surface-2 px-2.5 py-1 text-[11px] uppercase tracking-widest text-accent-ai">
                <Sparkles className="size-3" /> 30-minute working session
              </div>
              <DialogTitle className="font-display text-2xl tracking-tight">Book a ReconIQ demo</DialogTitle>
              <DialogDescription>
                See ReconIQ run against finance data similar to yours. We'll tailor the session to your close workflow.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={onSubmit} className="mt-2 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="work_email">Work email *</Label>
                <Input
                  id="work_email" type="email" autoComplete="email" placeholder="you@company.com"
                  value={form.work_email}
                  onChange={(e) => setForm({ ...form, work_email: e.target.value })}
                  aria-invalid={!!errors.work_email}
                />
                {errors.work_email && <p className="text-xs text-destructive">{errors.work_email}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="company">Company *</Label>
                  <Input
                    id="company" placeholder="Acme Corp"
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    aria-invalid={!!errors.company}
                  />
                  {errors.company && <p className="text-xs text-destructive">{errors.company}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="team_size">Finance team size *</Label>
                  <Select
                    value={form.team_size}
                    onValueChange={(v) => setForm({ ...form, team_size: v })}
                  >
                    <SelectTrigger id="team_size" aria-invalid={!!errors.team_size}>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {TEAM_SIZES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {errors.team_size && <p className="text-xs text-destructive">{errors.team_size}</p>}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="name">Your name <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input
                  id="name" autoComplete="name" placeholder="Jane Doe"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="message">What would you like to see? <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Textarea
                  id="message" rows={3} placeholder="e.g. Bank reconciliation across 6 entities, multi-currency"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-muted-foreground">By submitting you agree to be contacted about ReconIQ.</p>
                <Button type="submit" disabled={loading} className="gradient-ai text-white border-0">
                  {loading ? <><Loader2 className="size-4 mr-1.5 animate-spin" />Submitting</> : "Request demo"}
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
