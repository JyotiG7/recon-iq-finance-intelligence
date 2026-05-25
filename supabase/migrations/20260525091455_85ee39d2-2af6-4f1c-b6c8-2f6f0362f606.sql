
-- 1) demo_requests: add explicit restrictive no-client-access policies (service role bypasses RLS).
DROP POLICY IF EXISTS demo_requests_no_client_access ON public.demo_requests;
CREATE POLICY demo_requests_no_client_access ON public.demo_requests
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

-- 2) organization_members: prevent privilege escalation to 'owner' by non-owners
DROP POLICY IF EXISTS mem_admin_write ON public.organization_members;

CREATE POLICY mem_admin_insert ON public.organization_members
  FOR INSERT TO authenticated
  WITH CHECK (
    (has_org_role_at_least(organization_id, 'admin'::app_role)
      AND role <> 'owner'::app_role)
    OR has_org_role(organization_id, 'owner'::app_role)
    OR is_super_admin(auth.uid())
  );

CREATE POLICY mem_admin_update ON public.organization_members
  FOR UPDATE TO authenticated
  USING (
    has_org_role_at_least(organization_id, 'admin'::app_role)
    OR is_super_admin(auth.uid())
  )
  WITH CHECK (
    (has_org_role_at_least(organization_id, 'admin'::app_role)
      AND role <> 'owner'::app_role)
    OR has_org_role(organization_id, 'owner'::app_role)
    OR is_super_admin(auth.uid())
  );

CREATE POLICY mem_admin_delete ON public.organization_members
  FOR DELETE TO authenticated
  USING (
    has_org_role_at_least(organization_id, 'admin'::app_role)
    OR is_super_admin(auth.uid())
  );

-- 3) Revoke EXECUTE on SECURITY DEFINER helpers from public/authenticated/anon
REVOKE EXECUTE ON FUNCTION public.current_org_id() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_kyc_verified(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_org_member(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_org_role(uuid, app_role) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_org_role_at_least(uuid, app_role) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
