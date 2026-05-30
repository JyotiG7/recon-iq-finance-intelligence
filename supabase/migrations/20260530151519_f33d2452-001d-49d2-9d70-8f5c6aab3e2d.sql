-- Persistent reconciliations scoped to an organization.
CREATE TABLE public.reconciliations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id uuid NOT NULL,
  display_id text NOT NULL,
  name text NOT NULL,
  entity text NOT NULL,
  type text NOT NULL,
  period text NOT NULL,
  status text NOT NULL DEFAULT 'not_started',
  owner text NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  sla_hours integer NOT NULL DEFAULT 36,
  hours_to_sla integer NOT NULL DEFAULT 36,
  matched integer NOT NULL DEFAULT 0,
  total integer NOT NULL DEFAULT 0,
  exceptions integer NOT NULL DEFAULT 0,
  value numeric NOT NULL DEFAULT 0,
  last_run text NOT NULL DEFAULT '—',
  approval_hierarchy text,
  parent_entity text,
  tax_id text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, display_id)
);

CREATE INDEX idx_reconciliations_org ON public.reconciliations(organization_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.reconciliations TO authenticated;
GRANT ALL ON public.reconciliations TO service_role;

ALTER TABLE public.reconciliations ENABLE ROW LEVEL SECURITY;

CREATE POLICY rec_read
  ON public.reconciliations FOR SELECT
  USING (public.is_org_member(organization_id) OR public.is_super_admin(auth.uid()));

CREATE POLICY rec_write
  ON public.reconciliations FOR ALL
  USING ((public.is_org_member(organization_id) AND public.is_kyc_verified(organization_id)) OR public.is_super_admin(auth.uid()))
  WITH CHECK ((public.is_org_member(organization_id) AND public.is_kyc_verified(organization_id)) OR public.is_super_admin(auth.uid()));

CREATE TRIGGER trg_reconciliations_updated_at
  BEFORE UPDATE ON public.reconciliations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();