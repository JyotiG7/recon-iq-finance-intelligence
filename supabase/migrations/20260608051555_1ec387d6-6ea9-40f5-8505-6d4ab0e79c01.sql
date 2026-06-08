
-- 1) Prevent admins from inviting role='owner' (privilege escalation)
CREATE POLICY inv_no_owner_invite_by_non_owner
  ON public.org_invitations
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    role <> 'owner'
    OR public.has_org_role(organization_id, 'owner')
    OR public.is_super_admin(auth.uid())
  );

-- 2) Block all direct client writes to email_verification_codes (service role bypasses RLS)
CREATE POLICY ec_block_client_insert
  ON public.email_verification_codes
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

CREATE POLICY ec_block_client_update
  ON public.email_verification_codes
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY ec_block_client_delete
  ON public.email_verification_codes
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

-- 3) Block direct client inserts on profiles (handle_new_user trigger creates them via SECURITY DEFINER)
CREATE POLICY profiles_block_client_insert
  ON public.profiles
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);
