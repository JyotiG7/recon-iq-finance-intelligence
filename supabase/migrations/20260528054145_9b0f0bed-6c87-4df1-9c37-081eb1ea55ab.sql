-- Remove client-facing INSERT policies on integrity-sensitive tables.
-- Writes continue via edge functions using the service role (which bypasses RLS).

DROP POLICY IF EXISTS ae_insert ON public.audit_events;
DROP POLICY IF EXISTS ml_insert ON public.match_logs;
DROP POLICY IF EXISTS rl_insert ON public.rule_logs;

-- Restrict KYC submissions to org admins/owners (was: any member).
DROP POLICY IF EXISTS kyc_member_insert ON public.org_kyc_submissions;
CREATE POLICY kyc_admin_insert ON public.org_kyc_submissions
  FOR INSERT
  WITH CHECK (
    has_org_role_at_least(organization_id, 'admin'::app_role)
    OR is_super_admin(auth.uid())
  );