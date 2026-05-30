
-- 1) Restrictive policies blocking all client writes on log tables
CREATE POLICY "ae_no_client_write" ON public.audit_events
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE POLICY "ml_no_client_write" ON public.match_logs
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE POLICY "rl_no_client_write" ON public.rule_logs
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

-- 2) Restrict org_invitations SELECT to admins+owners (and super admins)
DROP POLICY IF EXISTS inv_member_read ON public.org_invitations;
CREATE POLICY "inv_admin_read" ON public.org_invitations
  FOR SELECT
  USING (has_org_role_at_least(organization_id, 'admin'::app_role) OR is_super_admin(auth.uid()));

-- 3) Prevent admin from editing their own membership row (no self role changes)
DROP POLICY IF EXISTS mem_admin_update ON public.organization_members;
CREATE POLICY "mem_admin_update" ON public.organization_members
  FOR UPDATE TO authenticated
  USING (
    (has_org_role_at_least(organization_id, 'admin'::app_role) AND user_id <> auth.uid())
    OR is_super_admin(auth.uid())
  )
  WITH CHECK (
    (
      (has_org_role_at_least(organization_id, 'admin'::app_role) AND user_id <> auth.uid() AND role <> 'owner'::app_role)
      OR (has_org_role(organization_id, 'owner'::app_role) AND user_id <> auth.uid())
      OR is_super_admin(auth.uid())
    )
  );

DROP POLICY IF EXISTS mem_admin_delete ON public.organization_members;
CREATE POLICY "mem_admin_delete" ON public.organization_members
  FOR DELETE TO authenticated
  USING (
    (has_org_role_at_least(organization_id, 'admin'::app_role) AND user_id <> auth.uid())
    OR is_super_admin(auth.uid())
  );
