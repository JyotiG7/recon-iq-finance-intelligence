import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/app/AuthProvider";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail, Copy, Loader2, UserPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { AppRole } from "@/app/AuthProvider";

interface Member { id: string; user_id: string; role: AppRole; joined_at: string; }
interface Invite { id: string; email: string; role: AppRole; token: string; expires_at: string; accepted_at: string | null; }

export default function TeamPage() {
  const { org, membership } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AppRole>("member");
  const [busy, setBusy] = useState(false);
  const canManage = membership?.role === "owner" || membership?.role === "admin";

  const load = async () => {
    if (!org) return;
    const [m, i] = await Promise.all([
      supabase.from("organization_members").select("id, user_id, role, joined_at").eq("organization_id", org.id),
      supabase.from("org_invitations").select("id, email, role, token, expires_at, accepted_at").eq("organization_id", org.id).is("accepted_at", null).order("created_at", { ascending: false }),
    ]);
    setMembers((m.data as Member[]) ?? []);
    setInvites((i.data as Invite[]) ?? []);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [org?.id]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("invite-teammate", { body: { email, role } });
      if (error) throw error;
      toast.success("Invitation created", { description: `Share the link with ${email}` });
      setEmail("");
      const link = `${window.location.origin}/invite/${data.token}`;
      try { await navigator.clipboard.writeText(link); toast.message("Invite link copied to clipboard"); } catch {}
      load();
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  const revoke = async (id: string) => {
    const { error } = await supabase.from("org_invitations").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Invitation revoked"); load(); }
  };

  return (
    <div className="px-6 py-6 max-w-[1100px] mx-auto">
      <PageHeader eyebrow="Workspace" title="Team & invitations" description="Invite teammates to collaborate on closes, reconciliations, and exception reviews." />

      {canManage && (
        <form onSubmit={invite} className="rounded-xl border border-border bg-surface-1 shadow-glass p-4 mb-6">
          <div className="flex items-center gap-2 mb-3"><UserPlus className="size-4 text-ai" /><div className="font-display font-semibold text-sm">Invite a teammate</div></div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input type="email" placeholder="teammate@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required className="flex-1" />
            <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
              <SelectTrigger className="sm:w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="member">Member</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" disabled={busy} className="gradient-ai text-white border-0 hover:opacity-90">
              {busy && <Loader2 className="size-3.5 animate-spin mr-2" />}<Mail className="size-3.5 mr-2" />Send invite
            </Button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden mb-6">
        <div className="px-4 py-3 border-b border-border font-display font-semibold text-sm">Members ({members.length})</div>
        <table className="w-full text-sm">
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="border-b border-border last:border-0">
                <td className="px-4 py-2.5 font-mono text-[12px] text-muted-foreground">{m.user_id.slice(0, 8)}…</td>
                <td className="px-4 py-2.5"><span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-surface-2 border border-border">{m.role}</span></td>
                <td className="px-4 py-2.5 text-[12px] text-muted-foreground text-right">joined {new Date(m.joined_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-border bg-surface-1 shadow-glass overflow-hidden">
        <div className="px-4 py-3 border-b border-border font-display font-semibold text-sm">Pending invitations ({invites.length})</div>
        {invites.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-muted-foreground">No pending invitations.</div>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {invites.map((inv) => {
                const link = `${window.location.origin}/invite/${inv.token}`;
                return (
                  <tr key={inv.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-2.5">{inv.email}</td>
                    <td className="px-4 py-2.5"><span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-surface-2 border border-border">{inv.role}</span></td>
                    <td className="px-4 py-2.5 text-[11px] text-muted-foreground">expires {new Date(inv.expires_at).toLocaleDateString()}</td>
                    <td className="px-4 py-2.5 text-right">
                      <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => { navigator.clipboard.writeText(link); toast.success("Link copied"); }}>
                        <Copy className="size-3" />Copy link
                      </Button>
                      {canManage && (
                        <Button size="sm" variant="ghost" className="gap-1.5 text-danger" onClick={() => revoke(inv.id)}>
                          <Trash2 className="size-3" />Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
