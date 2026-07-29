-- Per-reconciliation uploaded datasets (parsed rows + mapping)
CREATE TABLE public.recon_datasets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  recon_key text NOT NULL,
  side text NOT NULL CHECK (side IN ('A','B')),
  payload jsonb NOT NULL,
  staged_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, recon_key, side)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.recon_datasets TO authenticated;
GRANT ALL ON public.recon_datasets TO service_role;
ALTER TABLE public.recon_datasets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org members read recon datasets" ON public.recon_datasets
  FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "Org members write recon datasets" ON public.recon_datasets
  FOR ALL TO authenticated
  USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

CREATE TRIGGER recon_datasets_touch BEFORE UPDATE ON public.recon_datasets
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Per-reconciliation engine output
CREATE TABLE public.recon_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  recon_key text NOT NULL,
  matches jsonb NOT NULL DEFAULT '[]'::jsonb,
  unmatched_a jsonb NOT NULL DEFAULT '[]'::jsonb,
  unmatched_b jsonb NOT NULL DEFAULT '[]'::jsonb,
  carried jsonb,
  stats jsonb,
  has_results boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, recon_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.recon_results TO authenticated;
GRANT ALL ON public.recon_results TO service_role;
ALTER TABLE public.recon_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org members read recon results" ON public.recon_results
  FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "Org members write recon results" ON public.recon_results
  FOR ALL TO authenticated
  USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

CREATE TRIGGER recon_results_touch BEFORE UPDATE ON public.recon_results
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Org-level exceptions workspace state
CREATE TABLE public.recon_exception_state (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  audit jsonb NOT NULL DEFAULT '[]'::jsonb,
  analyses jsonb NOT NULL DEFAULT '{}'::jsonb,
  category_overrides jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.recon_exception_state TO authenticated;
GRANT ALL ON public.recon_exception_state TO service_role;
ALTER TABLE public.recon_exception_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org members read exception state" ON public.recon_exception_state
  FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "Org members write exception state" ON public.recon_exception_state
  FOR ALL TO authenticated
  USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

CREATE TRIGGER recon_exception_state_touch BEFORE UPDATE ON public.recon_exception_state
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX recon_datasets_org_key_idx ON public.recon_datasets (organization_id, recon_key);
CREATE INDEX recon_results_org_key_idx ON public.recon_results (organization_id, recon_key);
