-- 1. Create org_metadata table
CREATE TABLE public.org_metadata (
  organization_id uuid PRIMARY KEY,
  parent_entity uuid,
  recon_owner text,
  tax_id text,
  default_currency text,
  approval_hierarchy text,
  default_entity text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_metadata TO authenticated;
GRANT ALL ON public.org_metadata TO service_role;

ALTER TABLE public.org_metadata ENABLE ROW LEVEL SECURITY;

CREATE POLICY om_read ON public.org_metadata
  FOR SELECT USING (is_org_member(organization_id) OR is_super_admin(auth.uid()));

CREATE POLICY om_admin_write ON public.org_metadata
  FOR ALL
  USING (has_org_role_at_least(organization_id, 'admin'::app_role) OR is_super_admin(auth.uid()))
  WITH CHECK (has_org_role_at_least(organization_id, 'admin'::app_role) OR is_super_admin(auth.uid()));

CREATE TRIGGER trg_om_touch BEFORE UPDATE ON public.org_metadata
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 2. Audit trigger that writes immutable audit_events entries
CREATE OR REPLACE FUNCTION public.audit_org_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _changes jsonb := '{}'::jsonb;
  _fields text[] := ARRAY['parent_entity','recon_owner','tax_id','default_currency','approval_hierarchy','default_entity'];
  f text;
  old_v text;
  new_v text;
  _org uuid;
  _action text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    _org := OLD.organization_id;
    _action := 'org_metadata.deleted';
    FOREACH f IN ARRAY _fields LOOP
      EXECUTE format('SELECT ($1).%I::text', f) INTO old_v USING OLD;
      IF old_v IS NOT NULL THEN
        _changes := _changes || jsonb_build_object(f, jsonb_build_object('from', old_v, 'to', null));
      END IF;
    END LOOP;
  ELSIF TG_OP = 'INSERT' THEN
    _org := NEW.organization_id;
    _action := 'org_metadata.created';
    FOREACH f IN ARRAY _fields LOOP
      EXECUTE format('SELECT ($1).%I::text', f) INTO new_v USING NEW;
      IF new_v IS NOT NULL THEN
        _changes := _changes || jsonb_build_object(f, jsonb_build_object('from', null, 'to', new_v));
      END IF;
    END LOOP;
  ELSE
    _org := NEW.organization_id;
    _action := 'org_metadata.updated';
    FOREACH f IN ARRAY _fields LOOP
      EXECUTE format('SELECT ($1).%I::text', f) INTO old_v USING OLD;
      EXECUTE format('SELECT ($1).%I::text', f) INTO new_v USING NEW;
      IF old_v IS DISTINCT FROM new_v THEN
        _changes := _changes || jsonb_build_object(f, jsonb_build_object('from', old_v, 'to', new_v));
      END IF;
    END LOOP;
  END IF;

  IF _changes = '{}'::jsonb THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  INSERT INTO public.audit_events(organization_id, actor, action, target, details)
  VALUES (_org, auth.uid(), _action, _org::text, jsonb_build_object('changes', _changes));

  RETURN COALESCE(NEW, OLD);
END $$;

CREATE TRIGGER trg_audit_org_metadata
AFTER INSERT OR UPDATE OR DELETE ON public.org_metadata
FOR EACH ROW EXECUTE FUNCTION public.audit_org_metadata();