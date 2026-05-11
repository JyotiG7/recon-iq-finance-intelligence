
-- Enums
CREATE TYPE public.app_role AS ENUM ('owner','admin','member','viewer');
CREATE TYPE public.kyc_status AS ENUM ('unsubmitted','pending','verified','rejected');

-- Organizations
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  kyc_status public.kyc_status NOT NULL DEFAULT 'unsubmitted',
  kyc_submitted_at timestamptz,
  kyc_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Organization members
CREATE TABLE public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'member',
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id, user_id)
);
CREATE INDEX ON public.organization_members(user_id);
CREATE INDEX ON public.organization_members(organization_id);

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  avatar_url text,
  email text,
  email_verified_for_kyc boolean NOT NULL DEFAULT false,
  active_organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Invitations
CREATE TABLE public.org_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.app_role NOT NULL DEFAULT 'member',
  token text NOT NULL UNIQUE,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  accepted_at timestamptz,
  accepted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.org_invitations(organization_id);
CREATE INDEX ON public.org_invitations(email);

-- KYC submissions
CREATE TABLE public.org_kyc_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  legal_name text NOT NULL,
  country text NOT NULL,
  business_email_domain text NOT NULL,
  business_type text NOT NULL,
  tax_id text,
  description text,
  status public.kyc_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.org_kyc_submissions(organization_id);

-- Email verification codes
CREATE TABLE public.email_verification_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  attempts int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.email_verification_codes(user_id);

-- Uploaded dataset summaries
CREATE TABLE public.uploaded_dataset_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  side text NOT NULL CHECK (side IN ('A','B')),
  source_file text,
  sheet_name text,
  name text,
  row_count int NOT NULL DEFAULT 0,
  sum_amount numeric NOT NULL DEFAULT 0,
  min_date date,
  max_date date,
  currencies text[],
  mapping jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.uploaded_dataset_summaries(organization_id);

-- Reconciliation runs
CREATE TABLE public.reconciliation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  dataset_a_id uuid REFERENCES public.uploaded_dataset_summaries(id) ON DELETE SET NULL,
  dataset_b_id uuid REFERENCES public.uploaded_dataset_summaries(id) ON DELETE SET NULL,
  match_count int NOT NULL DEFAULT 0,
  exact int NOT NULL DEFAULT 0,
  fuzzy int NOT NULL DEFAULT 0,
  mm int NOT NULL DEFAULT 0,
  suggested int NOT NULL DEFAULT 0,
  unmatched int NOT NULL DEFAULT 0,
  avg_confidence int NOT NULL DEFAULT 0,
  run_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ran_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.reconciliation_runs(organization_id);

-- Tenant exceptions
CREATE TABLE public.tenant_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text,
  amount numeric,
  status text NOT NULL DEFAULT 'open',
  severity text NOT NULL DEFAULT 'medium',
  assignee text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.tenant_exceptions(organization_id);

-- Audit events (append-only)
CREATE TABLE public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_label text,
  action text NOT NULL,
  target text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.audit_events(organization_id);

-- Helpers
CREATE OR REPLACE FUNCTION public.is_org_member(_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.organization_members WHERE organization_id = _org AND user_id = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(_org uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.organization_members WHERE organization_id = _org AND user_id = auth.uid() AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.has_org_role_at_least(_org uuid, _min public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  -- owner > admin > member > viewer
  SELECT EXISTS(
    SELECT 1 FROM public.organization_members
    WHERE organization_id = _org AND user_id = auth.uid()
    AND CASE role
          WHEN 'owner' THEN 4 WHEN 'admin' THEN 3 WHEN 'member' THEN 2 WHEN 'viewer' THEN 1
        END >=
        CASE _min
          WHEN 'owner' THEN 4 WHEN 'admin' THEN 3 WHEN 'member' THEN 2 WHEN 'viewer' THEN 1
        END
  );
$$;

CREATE OR REPLACE FUNCTION public.current_org_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT active_organization_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_kyc_verified(_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.organizations WHERE id = _org AND kyc_status = 'verified');
$$;

-- Updated-at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER trg_orgs_touch BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_exc_touch BEFORE UPDATE ON public.tenant_exceptions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Auto-create profile + personal org on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _org_id uuid;
  _name text;
  _slug text;
  _full text;
BEGIN
  _full := COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1));
  _name := COALESCE(NEW.raw_user_meta_data->>'organization_name', _full || '''s Workspace');
  _slug := lower(regexp_replace(_name, '[^a-z0-9]+', '-', 'gi')) || '-' || substr(NEW.id::text, 1, 6);

  INSERT INTO public.organizations(name, slug, created_by) VALUES (_name, _slug, NEW.id) RETURNING id INTO _org_id;
  INSERT INTO public.organization_members(organization_id, user_id, role) VALUES (_org_id, NEW.id, 'owner');
  INSERT INTO public.profiles(id, full_name, email, active_organization_id, avatar_url)
    VALUES (NEW.id, _full, NEW.email, _org_id, NEW.raw_user_meta_data->>'avatar_url');
  RETURN NEW;
END $$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable RLS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_kyc_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_verification_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_dataset_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reconciliation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY profiles_self_read ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY profiles_self_update ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Organizations
CREATE POLICY org_member_read ON public.organizations FOR SELECT USING (public.is_org_member(id));
CREATE POLICY org_admin_update ON public.organizations FOR UPDATE USING (public.has_org_role_at_least(id, 'admin')) WITH CHECK (public.has_org_role_at_least(id, 'admin'));

-- Members
CREATE POLICY mem_read ON public.organization_members FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY mem_admin_write ON public.organization_members FOR ALL
  USING (public.has_org_role_at_least(organization_id, 'admin'))
  WITH CHECK (public.has_org_role_at_least(organization_id, 'admin'));

-- Invitations
CREATE POLICY inv_member_read ON public.org_invitations FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY inv_admin_write ON public.org_invitations FOR ALL
  USING (public.has_org_role_at_least(organization_id, 'admin'))
  WITH CHECK (public.has_org_role_at_least(organization_id, 'admin'));

-- KYC submissions
CREATE POLICY kyc_member_read ON public.org_kyc_submissions FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY kyc_member_insert ON public.org_kyc_submissions FOR INSERT WITH CHECK (public.is_org_member(organization_id));

-- Email codes (owner only)
CREATE POLICY ec_self_read ON public.email_verification_codes FOR SELECT USING (user_id = auth.uid());

-- Tenant tables (read = member, write = member + KYC verified)
CREATE POLICY ds_read ON public.uploaded_dataset_summaries FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY ds_write ON public.uploaded_dataset_summaries FOR ALL
  USING (public.is_org_member(organization_id) AND public.is_kyc_verified(organization_id))
  WITH CHECK (public.is_org_member(organization_id) AND public.is_kyc_verified(organization_id));

CREATE POLICY rr_read ON public.reconciliation_runs FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY rr_write ON public.reconciliation_runs FOR ALL
  USING (public.is_org_member(organization_id) AND public.is_kyc_verified(organization_id))
  WITH CHECK (public.is_org_member(organization_id) AND public.is_kyc_verified(organization_id));

CREATE POLICY exc_read ON public.tenant_exceptions FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY exc_write ON public.tenant_exceptions FOR ALL
  USING (public.is_org_member(organization_id) AND public.is_kyc_verified(organization_id))
  WITH CHECK (public.is_org_member(organization_id) AND public.is_kyc_verified(organization_id));

-- Audit events: insert by member, no update/delete
CREATE POLICY ae_read ON public.audit_events FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY ae_insert ON public.audit_events FOR INSERT WITH CHECK (public.is_org_member(organization_id));
