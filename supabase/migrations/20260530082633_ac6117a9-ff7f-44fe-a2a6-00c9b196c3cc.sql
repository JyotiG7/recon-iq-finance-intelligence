CREATE OR REPLACE FUNCTION public.audit_org_metadata()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _changes jsonb := '{}'::jsonb;
  _fields text[] := ARRAY['parent_entity','recon_owner','tax_id','default_currency','approval_hierarchy','default_entity','close_period_end'];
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
END $function$;