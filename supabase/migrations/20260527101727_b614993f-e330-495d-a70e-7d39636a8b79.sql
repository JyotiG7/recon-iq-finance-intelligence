GRANT EXECUTE ON FUNCTION public.is_org_member(uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.has_org_role(uuid, app_role) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.has_org_role_at_least(uuid, app_role) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin(uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_kyc_verified(uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.current_org_id() TO authenticated, anon;