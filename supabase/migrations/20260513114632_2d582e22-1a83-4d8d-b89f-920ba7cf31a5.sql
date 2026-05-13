INSERT INTO public.platform_roles (user_id, role)
SELECT u.id, 'super_admin'::platform_role
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.platform_roles WHERE role = 'super_admin')
ORDER BY u.created_at ASC
LIMIT 1
ON CONFLICT DO NOTHING;