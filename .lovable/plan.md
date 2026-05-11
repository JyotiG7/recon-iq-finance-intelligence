# Make sanjay@ficxit.com a Platform Super Admin

Adds a platform-wide (cross-organization) super admin capability and grants it to Sanjay. Org-scoped roles (`owner/admin/member/viewer`) stay unchanged.

## 1. Database (migration)

Create a dedicated table for platform-level roles — kept separate from `organization_members` to avoid privilege-escalation patterns and follow the user_roles best practice.

```sql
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

-- SECURITY DEFINER helper (avoids recursive RLS)
CREATE OR REPLACE FUNCTION public.is_super_admin(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_roles WHERE user_id = _uid AND role = 'super_admin');
$$;

-- Self-read; only super admins can manage
CREATE POLICY pr_self_read ON public.platform_roles
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()));
CREATE POLICY pr_admin_write ON public.platform_roles
  FOR ALL USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- Extend existing org-scoped policies so super admins can read/write across all orgs
-- Tables: organizations, organization_members, audit_events, tenant_exceptions,
--         reconciliation_runs, uploaded_dataset_summaries, org_invitations, org_kyc_submissions
-- Pattern: add OR public.is_super_admin(auth.uid()) to USING/WITH CHECK
```

A separate **insert** step (not a migration) seeds Sanjay:
```sql
INSERT INTO public.platform_roles(user_id, role)
VALUES ('a3f3aed5-2d79-4d6a-99d8-3ad7ae858d04', 'super_admin');
```

## 2. Frontend

- `src/app/AuthProvider.tsx`: load `is_super_admin` flag once per session via the helper RPC; expose `isSuperAdmin: boolean` on the auth context.
- `src/app/RequireAuth.tsx` / route gating: super admins bypass KYC / org checks.
- `src/app/TopBar.tsx`: small "Super Admin" badge next to the avatar when flag is true (visual only).

No new admin UI pages in this pass — that can be a follow-up. The role simply unlocks cross-org reads/writes everywhere RLS is enforced.

## 3. Out of scope (call out, don't build)

- A dedicated `/admin` back-office (org list, KYC review, impersonation).
- Audit logging of super-admin actions (recommended next step).

## Files to change

- new migration (schema + policy updates)
- `src/app/AuthProvider.tsx`
- `src/app/TopBar.tsx`
