import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";

export type AppRole = "owner" | "admin" | "member" | "viewer";
export type KycStatus = "unsubmitted" | "pending" | "verified" | "rejected";

export interface OrgCtx {
  id: string;
  name: string;
  slug: string;
  kyc_status: KycStatus;
}
export interface ProfileCtx {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  email_verified_for_kyc: boolean;
  active_organization_id: string | null;
  is_demo: boolean;
}
export interface MembershipCtx {
  role: AppRole;
}

interface Ctx {
  session: Session | null;
  user: User | null;
  profile: ProfileCtx | null;
  org: OrgCtx | null;
  membership: MembershipCtx | null;
  isSuperAdmin: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileCtx | null>(null);
  const [org, setOrg] = useState<OrgCtx | null>(null);
  const [membership, setMembership] = useState<MembershipCtx | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadCtx = async (uid: string) => {
    const { data: prof } = await supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url, email_verified_for_kyc, active_organization_id, is_demo")
      .eq("id", uid)
      .maybeSingle();
    setProfile((prof as ProfileCtx) ?? null);
    const { data: pr } = await supabase
      .from("platform_roles")
      .select("role")
      .eq("user_id", uid)
      .eq("role", "super_admin")
      .maybeSingle();
    setIsSuperAdmin(!!pr);
    if (prof?.active_organization_id) {
      const [{ data: o }, { data: m }] = await Promise.all([
        supabase.from("organizations").select("id, name, slug, kyc_status").eq("id", prof.active_organization_id).maybeSingle(),
        supabase.from("organization_members").select("role").eq("organization_id", prof.active_organization_id).eq("user_id", uid).maybeSingle(),
      ]);
      setOrg((o as OrgCtx) ?? null);
      setMembership((m as MembershipCtx) ?? null);
    } else { setOrg(null); setMembership(null); }
  };

  const refresh = async () => { if (user) await loadCtx(user.id); };

  useEffect(() => {
    // subscribe FIRST per Lovable rule
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s); setUser(s?.user ?? null);
      if (s?.user) {
        // defer to avoid deadlock
        setTimeout(() => loadCtx(s.user.id).finally(() => setLoading(false)), 0);
      } else {
        setProfile(null); setOrg(null); setMembership(null); setIsSuperAdmin(false); setLoading(false);
      }
    });
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s); setUser(s?.user ?? null);
      if (s?.user) loadCtx(s.user.id).finally(() => setLoading(false));
      else setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => { await supabase.auth.signOut(); };

  return (
    <AuthCtx.Provider value={{ session, user, profile, org, membership, isSuperAdmin, loading, refresh, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth must be used within AuthProvider");
  return c;
}

/** Compute the right post-login destination based on onboarding state. */
export function resolveOnboardingDest(
  profile: ProfileCtx | null,
  org: OrgCtx | null,
  preferred?: string | null,
): string {
  if (!profile) return "/app";
  if (!profile.email_verified_for_kyc) return "/onboarding/verify-email";
  if (org && (org.kyc_status === "unsubmitted" || org.kyc_status === "rejected")) {
    return "/onboarding/kyc";
  }
  return preferred || "/app";
}
