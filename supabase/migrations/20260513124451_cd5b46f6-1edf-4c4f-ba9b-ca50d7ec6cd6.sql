
-- Enums
DO $$ BEGIN
  CREATE TYPE public.recon_side AS ENUM ('A','B');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE public.rule_type AS ENUM ('exact_match','transformation_match','tolerance_match','aggregation_match');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE public.match_type AS ENUM ('one_to_one','one_to_many','many_to_one','many_to_many');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE public.match_status AS ENUM ('auto','review','accepted','rejected');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE public.txn_status AS ENUM ('open','matched','exception');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE public.exception_category AS ENUM ('timing_difference','permanent_difference','acceptable_variance','investigation_required');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- upload_versions
CREATE TABLE IF NOT EXISTS public.upload_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  side recon_side NOT NULL,
  source_file text NOT NULL,
  sheet_name text,
  row_count int NOT NULL DEFAULT 0,
  mapping jsonb,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.upload_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY uv_read ON public.upload_versions FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY uv_write ON public.upload_versions FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()));

-- transactions
CREATE TABLE IF NOT EXISTS public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  upload_version_id uuid REFERENCES public.upload_versions(id) ON DELETE SET NULL,
  side recon_side NOT NULL,
  raw_data jsonb,
  normalized_data jsonb,
  reference text,
  normalized_ref text,
  amount numeric,
  txn_date date,
  entity text,
  currency text,
  party text,
  description text,
  status txn_status NOT NULL DEFAULT 'open',
  dedupe_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, dedupe_hash)
);
CREATE INDEX IF NOT EXISTS idx_txn_org_ref ON public.transactions(organization_id, normalized_ref);
CREATE INDEX IF NOT EXISTS idx_txn_org_date ON public.transactions(organization_id, txn_date);
CREATE INDEX IF NOT EXISTS idx_txn_org_amount ON public.transactions(organization_id, amount);
CREATE INDEX IF NOT EXISTS idx_txn_org_entity ON public.transactions(organization_id, entity);
CREATE INDEX IF NOT EXISTS idx_txn_org_status ON public.transactions(organization_id, status);
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tx_read ON public.transactions FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY tx_write ON public.transactions FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()));

-- rules
CREATE TABLE IF NOT EXISTS public.rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  name text NOT NULL,
  type rule_type NOT NULL,
  conditions jsonb NOT NULL DEFAULT '{}'::jsonb,
  priority int NOT NULL DEFAULT 100,
  scope jsonb NOT NULL DEFAULT '{"kind":"global"}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  version int NOT NULL DEFAULT 1,
  created_by uuid,
  approved_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_rules_org_active_priority ON public.rules(organization_id, active, priority DESC);
ALTER TABLE public.rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY rules_read ON public.rules FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY rules_write ON public.rules FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()));
CREATE TRIGGER trg_rules_touch BEFORE UPDATE ON public.rules
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- rule_logs
CREATE TABLE IF NOT EXISTS public.rule_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  rule_id uuid,
  changes jsonb,
  actor uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rule_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY rl_read ON public.rule_logs FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY rl_insert ON public.rule_logs FOR INSERT WITH CHECK (is_org_member(organization_id) OR is_super_admin(auth.uid()));

-- matches
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  transaction_ids uuid[] NOT NULL,
  match_type match_type NOT NULL,
  rule_id uuid REFERENCES public.rules(id) ON DELETE SET NULL,
  confidence_score int NOT NULL DEFAULT 0,
  status match_status NOT NULL DEFAULT 'auto',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_matches_org_status ON public.matches(organization_id, status);
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY m_read ON public.matches FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY m_write ON public.matches FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()));

-- match_logs
CREATE TABLE IF NOT EXISTS public.match_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  match_id uuid REFERENCES public.matches(id) ON DELETE CASCADE,
  signals jsonb,
  explanation text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.match_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_read ON public.match_logs FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY ml_insert ON public.match_logs FOR INSERT WITH CHECK (is_org_member(organization_id) OR is_super_admin(auth.uid()));

-- exceptions_v2
CREATE TABLE IF NOT EXISTS public.exceptions_v2 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  transaction_id uuid REFERENCES public.transactions(id) ON DELETE CASCADE,
  match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL,
  category exception_category NOT NULL DEFAULT 'investigation_required',
  reason text,
  status text NOT NULL DEFAULT 'open',
  assigned_to uuid,
  ai_suggestion jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.exceptions_v2 ENABLE ROW LEVEL SECURITY;
CREATE POLICY ex2_read ON public.exceptions_v2 FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY ex2_write ON public.exceptions_v2 FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()));
CREATE TRIGGER trg_ex2_touch BEFORE UPDATE ON public.exceptions_v2
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- match_actions
CREATE TABLE IF NOT EXISTS public.match_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  actor uuid,
  action text NOT NULL,
  comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.match_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY ma_read ON public.match_actions FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY ma_insert ON public.match_actions FOR INSERT WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()));

-- rule_telemetry
CREATE TABLE IF NOT EXISTS public.rule_telemetry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  rule_id uuid NOT NULL REFERENCES public.rules(id) ON DELETE CASCADE,
  uses int NOT NULL DEFAULT 0,
  accepts int NOT NULL DEFAULT 0,
  rejects int NOT NULL DEFAULT 0,
  overrides int NOT NULL DEFAULT 0,
  sum_confidence int NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  UNIQUE (organization_id, rule_id)
);
ALTER TABLE public.rule_telemetry ENABLE ROW LEVEL SECURITY;
CREATE POLICY rt_read ON public.rule_telemetry FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));
CREATE POLICY rt_write ON public.rule_telemetry FOR ALL
  USING ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()))
  WITH CHECK ((is_org_member(organization_id) AND is_kyc_verified(organization_id)) OR is_super_admin(auth.uid()));
