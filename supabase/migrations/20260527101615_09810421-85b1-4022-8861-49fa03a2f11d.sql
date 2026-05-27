-- Add missing PostgREST grants for all public tables.
-- Without these, RLS-protected tables return 403 even for authorized users.

-- Auth-only tables (no anon access; all policies scope to auth.uid() or org membership)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.organizations TO authenticated;
GRANT ALL ON public.organizations TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.organization_members TO authenticated;
GRANT ALL ON public.organization_members TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.platform_roles TO authenticated;
GRANT ALL ON public.platform_roles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_invitations TO authenticated;
GRANT ALL ON public.org_invitations TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_kyc_submissions TO authenticated;
GRANT ALL ON public.org_kyc_submissions TO service_role;

GRANT SELECT, INSERT ON public.email_verification_codes TO authenticated;
GRANT ALL ON public.email_verification_codes TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.audit_events TO authenticated;
GRANT ALL ON public.audit_events TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.upload_versions TO authenticated;
GRANT ALL ON public.upload_versions TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.uploaded_dataset_summaries TO authenticated;
GRANT ALL ON public.uploaded_dataset_summaries TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.matches TO authenticated;
GRANT ALL ON public.matches TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_actions TO authenticated;
GRANT ALL ON public.match_actions TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_logs TO authenticated;
GRANT ALL ON public.match_logs TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rules TO authenticated;
GRANT ALL ON public.rules TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rule_logs TO authenticated;
GRANT ALL ON public.rule_logs TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rule_telemetry TO authenticated;
GRANT ALL ON public.rule_telemetry TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.reconciliation_runs TO authenticated;
GRANT ALL ON public.reconciliation_runs TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.exceptions_v2 TO authenticated;
GRANT ALL ON public.exceptions_v2 TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_exceptions TO authenticated;
GRANT ALL ON public.tenant_exceptions TO service_role;

-- demo_requests is denied to all client roles by RLS; only service_role uses it
GRANT ALL ON public.demo_requests TO service_role;