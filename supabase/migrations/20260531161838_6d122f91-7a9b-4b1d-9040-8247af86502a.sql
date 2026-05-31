DROP POLICY IF EXISTS ae_no_client_write ON public.audit_events;

GRANT SELECT, INSERT ON public.audit_events TO authenticated;
GRANT ALL ON public.audit_events TO service_role;

DROP POLICY IF EXISTS ae_member_write ON public.audit_events;
CREATE POLICY ae_member_write
  ON public.audit_events
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_org_member(organization_id) AND ((actor IS NULL) OR (actor = auth.uid())));

DROP POLICY IF EXISTS ae_no_client_update ON public.audit_events;
CREATE POLICY ae_no_client_update
  ON public.audit_events
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS ae_no_client_delete ON public.audit_events;
CREATE POLICY ae_no_client_delete
  ON public.audit_events
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

DROP TRIGGER IF EXISTS trg_audit_org_metadata ON public.org_metadata;
CREATE TRIGGER trg_audit_org_metadata
AFTER INSERT OR UPDATE OR DELETE ON public.org_metadata
FOR EACH ROW EXECUTE FUNCTION public.audit_org_metadata();