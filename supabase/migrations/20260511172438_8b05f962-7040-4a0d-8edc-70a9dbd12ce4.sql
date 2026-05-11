
CREATE TYPE public.platform_role AS ENUM ('super_admin');

CREATE TABLE public.platform_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.platform_role NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by uuid,
  UNIQUE(user_id, role)
);

ALTER TABLE public.platform_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_super_admin(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_roles WHERE user_id = _uid AND role = 'super_admin');
$$;

CREATE POLICY pr_self_read ON public.platform_roles
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()));
CREATE POLICY pr_admin_write ON public.platform_roles
  FOR ALL USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- organizations
DROP POLICY IF EXISTS org_member_read ON public.organizations;
CREATE POLICY org_member_read ON public.organizations FOR SELECT
  USING (is_org_member(id) OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS org_admin_update ON public.organizations;
CREATE POLICY org_admin_update ON public.organizations FOR UPDATE
  USING (has_org_role_at_least(id, 'admin'::app_role) OR public.is_super_admin(auth.uid()))
  WITH CHECK (has_org_role_at_least(id, 'admin'::app_role) OR public.is_super_admin(auth.uid()));

-- organization_members
DROP POLICY IF EXISTS mem_read ON public.organization_members;
CREATE POLICY mem_read ON public.organization_members FOR SELECT
  USING (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS mem_admin_write ON public.organization_members;
CREATE POLICY mem_admin_write ON public.organization_members FOR ALL
  USING (has_org_role_at_least(organization_id, 'admin'::app_role) OR public.is_super_admin(auth.uid()))
  WITH CHECK (has_org_role_at_least(organization_id, 'admin'::app_role) OR public.is_super_admin(auth.uid()));

-- org_invitations
DROP POLICY IF EXISTS inv_member_read ON public.org_invitations;
CREATE POLICY inv_member_read ON public.org_invitations FOR SELECT
  USING (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS inv_admin_write ON public.org_invitations;
CREATE POLICY inv_admin_write ON public.org_invitations FOR ALL
  USING (has_org_role_at_least(organization_id, 'admin'::app_role) OR public.is_super_admin(auth.uid()))
  WITH CHECK (has_org_role_at_least(organization_id, 'admin'::app_role) OR public.is_super_admin(auth.uid()));

-- org_kyc_submissions
DROP POLICY IF EXISTS kyc_member_read ON public.org_kyc_submissions;
CREATE POLICY kyc_member_read ON public.org_kyc_submissions FOR SELECT
  USING (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS kyc_member_insert ON public.org_kyc_submissions;
CREATE POLICY kyc_member_insert ON public.org_kyc_submissions FOR INSERT
  WITH CHECK (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));
CREATE POLICY kyc_super_update ON public.org_kyc_submissions FOR UPDATE
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- audit_events
DROP POLICY IF EXISTS ae_read ON public.audit_events;
CREATE POLICY ae_read ON public.audit_events FOR SELECT
  USING (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS ae_insert ON public.audit_events;
CREATE POLICY ae_insert ON public.audit_events FOR INSERT
  WITH CHECK (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));

-- tenant_exceptions
DROP POLICY IF EXISTS exc_read ON public.tenant_exceptions;
CREATE POLICY exc_read ON public.tenant_exceptions FOR SELECT
  USING (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS exc_write ON public.tenant_exceptions;
CREATE POLICY exc_write ON public.tenant_exceptions FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR public.is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR public.is_super_admin(auth.uid()));

-- reconciliation_runs
DROP POLICY IF EXISTS rr_read ON public.reconciliation_runs;
CREATE POLICY rr_read ON public.reconciliation_runs FOR SELECT
  USING (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS rr_write ON public.reconciliation_runs;
CREATE POLICY rr_write ON public.reconciliation_runs FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR public.is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR public.is_super_admin(auth.uid()));

-- uploaded_dataset_summaries
DROP POLICY IF EXISTS ds_read ON public.uploaded_dataset_summaries;
CREATE POLICY ds_read ON public.uploaded_dataset_summaries FOR SELECT
  USING (is_org_member(organization_id) OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS ds_write ON public.uploaded_dataset_summaries;
CREATE POLICY ds_write ON public.uploaded_dataset_summaries FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR public.is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR public.is_super_admin(auth.uid()));
